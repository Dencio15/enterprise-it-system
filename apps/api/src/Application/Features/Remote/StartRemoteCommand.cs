using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Remote;

/// <summary>Asks the person at the PC. The picture only starts after they press OK there.</summary>
public record StartRemoteCommand(Guid MachineId, bool Control, string ConnectionId) : IRequest<Result<Guid>>;

public class StartRemoteCommandHandler(
    IMachineRepository machines, IUserRepository users, ICurrentUser caller,
    IRemoteSessions sessions, IAgentNotifier agents, IAuditService audit) : IRequestHandler<StartRemoteCommand, Result<Guid>>
{
    public async Task<Result<Guid>> Handle(StartRemoteCommand request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.ConnectionId)) return Result.Fail("No live connection to the server. Try again in a moment.");
        var user = caller.Id is { } id ? await users.GetByIdAsync(id, ct) : null;
        if (user is null) return Result.Fail("User not found.");
        var machine = await machines.GetByIdAsync(request.MachineId, ct);
        if (machine is null) return Result.Fail("Machine not found.");
        if (!agents.IsConnected(machine.Id)) return Result.Fail("This PC is not online.");

        var session = new RemoteSession(Guid.NewGuid(), machine.Id, machine.Hostname, user.Id, request.ConnectionId, request.Control);
        if (!sessions.TryAdd(session)) return Result.Fail("Someone is already connected to this PC, or waiting for an answer.");
        try
        {
            await audit.LogAsync("Machine.RemoteRequested", "Machine", machine.Id, user.Id, $"machine={machine.Hostname} control={request.Control}", ct);
            await agents.SendAsync(machine.Id, new { type = "remoteStart", sessionId = session.Id, user = user.Username, control = session.Control }, ct);
        }
        catch
        {
            sessions.Remove(session);
            throw;
        }
        return Result.Ok(session.Id);
    }
}

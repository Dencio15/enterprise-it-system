using EnterpriseIT.Application.Interfaces;
using MediatR;

namespace EnterpriseIT.Application.Features.Remote;

/// <summary>The person at the PC pressed OK.</summary>
public record AllowRemoteCommand(Guid MachineId, Guid SessionId) : IRequest;

public class AllowRemoteCommandHandler(IRemoteSessions sessions, IRemoteViewer viewer, IAuditService audit) : IRequestHandler<AllowRemoteCommand>
{
    public async Task Handle(AllowRemoteCommand request, CancellationToken ct)
    {
        var session = sessions.ForMachine(request.MachineId);
        if (session is null || session.Id != request.SessionId || session.AllowedAt is not null) return;
        await audit.LogAsync("Machine.RemoteStarted", "Machine", session.MachineId, session.UserId, $"machine={session.Hostname} control={session.Control}", ct);
        session.AllowedAt = DateTimeOffset.UtcNow;
        await viewer.AllowedAsync(session, ct);
    }
}

using EnterpriseIT.Application.Interfaces;
using MediatR;

namespace EnterpriseIT.Application.Features.Remote;

/// <summary>Ends every session that fits all the given values. At least one is needed.</summary>
public record EndRemoteCommand(string Reason, Guid? SessionId = null, Guid? MachineId = null, Guid? UserId = null, string? ConnectionId = null) : IRequest;

public class EndRemoteCommandHandler(IRemoteSessions sessions, IRemoteViewer viewer, IAgentNotifier agents, IAuditService audit)
    : IRequestHandler<EndRemoteCommand>
{
    public async Task Handle(EndRemoteCommand r, CancellationToken ct)
    {
        if (r is { SessionId: null, MachineId: null, UserId: null, ConnectionId: null }) return;
        var ending = sessions.All().Where(s =>
            (r.SessionId is null || s.Id == r.SessionId) && (r.MachineId is null || s.MachineId == r.MachineId) &&
            (r.UserId is null || s.UserId == r.UserId) && (r.ConnectionId is null || s.ConnectionId == r.ConnectionId));

        foreach (var session in ending)
        {
            if (!sessions.Remove(session)) continue;
            var length = session.AllowedAt is { } start ? $"{(DateTimeOffset.UtcNow - start).TotalSeconds:F0} seconds" : "never started";
            await audit.LogAsync("Machine.RemoteEnded", "Machine", session.MachineId, session.UserId, $"machine={session.Hostname} length={length} reason={r.Reason}", ct);
            await viewer.EndedAsync(session, r.Reason, ct);
            // Last: a PC that just dropped off can make this fail, and it stops by itself then
            await agents.SendAsync(session.MachineId, new { type = "remoteEnd", sessionId = session.Id }, ct);
        }
    }
}

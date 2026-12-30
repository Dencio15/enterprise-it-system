using System.Collections.Concurrent;
using EnterpriseIT.Api.Hubs;
using EnterpriseIT.Application.Interfaces;
using Microsoft.AspNetCore.SignalR;

namespace EnterpriseIT.Api.Services;

public class RemoteSessions : IRemoteSessions
{
    private readonly ConcurrentDictionary<Guid, RemoteSession> _byMachine = new();

    public bool TryAdd(RemoteSession session) => _byMachine.TryAdd(session.MachineId, session);
    public RemoteSession? ForMachine(Guid machineId) => _byMachine.GetValueOrDefault(machineId);
    public IReadOnlyList<RemoteSession> All() => [.. _byMachine.Values];
    public bool Remove(RemoteSession session)
    {
        // By id: AllowedAt is part of record equality and can change in between
        return _byMachine.TryGetValue(session.MachineId, out var now) && now.Id == session.Id
            && _byMachine.TryRemove(KeyValuePair.Create(session.MachineId, now));
    }
}

public class SignalRRemoteViewer(IHubContext<MachineHub> hub) : IRemoteViewer
{
    public Task AllowedAsync(RemoteSession s, CancellationToken ct = default) =>
        hub.Clients.Client(s.ConnectionId).SendAsync("RemoteAllowed", new { sessionId = s.Id }, ct);
    public Task EndedAsync(RemoteSession s, string reason, CancellationToken ct = default) =>
        hub.Clients.Client(s.ConnectionId).SendAsync("RemoteEnded", new { sessionId = s.Id, reason }, ct);
}

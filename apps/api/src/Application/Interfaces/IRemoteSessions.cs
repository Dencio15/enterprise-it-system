namespace EnterpriseIT.Application.Interfaces;

/// <summary>One person looking at one PC. ConnectionId is the live connection the picture goes to.</summary>
public record RemoteSession(Guid Id, Guid MachineId, string Hostname, Guid UserId, string ConnectionId, bool Control)
{
    /// <summary>Set once the person at the PC pressed OK. Nothing is passed on before that.</summary>
    public DateTimeOffset? AllowedAt { get; set; }
}

/// <summary>The remote sessions going on right now. Kept in memory: a server restart ends them all.</summary>
public interface IRemoteSessions
{
    /// <summary>False when someone is already on this PC.</summary>
    bool TryAdd(RemoteSession session);
    RemoteSession? ForMachine(Guid machineId);
    IReadOnlyList<RemoteSession> All();
    /// <summary>False when it had already ended.</summary>
    bool Remove(RemoteSession session);
}

/// <summary>Tells the app of the person who is looking.</summary>
public interface IRemoteViewer
{
    Task AllowedAsync(RemoteSession session, CancellationToken ct = default);
    Task EndedAsync(RemoteSession session, string reason, CancellationToken ct = default);
}

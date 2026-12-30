using System.Net.WebSockets;

namespace EnterpriseIT.Api.WebSockets;

public interface IAgentConnectionManager
{
    SemaphoreSlim Gate(Guid machineId);
    bool IsCurrent(Guid machineId, WebSocket socket);
    void Abort(Guid machineId);
    void Register(Guid machineId, WebSocket socket);
    /// <summary>False when a newer connection already replaced this one.</summary>
    bool Unregister(Guid machineId, WebSocket socket);
    bool IsConnected(Guid machineId);
    Task SendAsync(Guid machineId, object message, CancellationToken ct = default);
}

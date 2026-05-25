using System.Net.WebSockets;

namespace EnterpriseIT.Api.WebSockets;

public interface IAgentConnectionManager
{
    void Register(Guid machineId, WebSocket socket);
    void Unregister(Guid machineId);
    bool IsConnected(Guid machineId);
    Task SendAsync(Guid machineId, object message, CancellationToken ct = default);
}

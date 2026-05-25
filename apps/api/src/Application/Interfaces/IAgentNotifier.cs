namespace EnterpriseIT.Application.Interfaces;

/// <summary>Sends JSON payloads to connected agents over WebSocket.</summary>
public interface IAgentNotifier
{
    bool IsConnected(Guid machineId);
    Task SendAsync(Guid machineId, object message, CancellationToken ct = default);
}

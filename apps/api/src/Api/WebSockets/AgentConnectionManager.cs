using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using EnterpriseIT.Application.Interfaces;

namespace EnterpriseIT.Api.WebSockets;

public class AgentConnectionManager : IAgentConnectionManager, IAgentNotifier
{
    private readonly ConcurrentDictionary<Guid, WebSocket> _connections = new();

    public void Register(Guid machineId, WebSocket socket) =>
        _connections[machineId] = socket;

    public bool Unregister(Guid machineId, WebSocket socket) =>
        _connections.TryRemove(KeyValuePair.Create(machineId, socket));

    public bool IsConnected(Guid machineId) =>
        _connections.TryGetValue(machineId, out var ws) &&
        ws.State == WebSocketState.Open;

    public async Task SendAsync(Guid machineId, object message, CancellationToken ct = default)
    {
        if (!_connections.TryGetValue(machineId, out var ws) || ws.State != WebSocketState.Open)
            return;

        var json = JsonSerializer.Serialize(message, JsonSerializerOptions.Web);
        var bytes = Encoding.UTF8.GetBytes(json);
        await ws.SendAsync(bytes, WebSocketMessageType.Text, endOfMessage: true, ct);
    }
}

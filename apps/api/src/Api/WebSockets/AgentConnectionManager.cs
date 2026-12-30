using System.Collections.Concurrent;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using EnterpriseIT.Application.Interfaces;

namespace EnterpriseIT.Api.WebSockets;

public class AgentConnectionManager : IAgentConnectionManager, IAgentNotifier
{
    private readonly ConcurrentDictionary<Guid, WebSocket> _connections = new();

    // Bounded striped gates serialize ownership and status transitions. Sends use a separate lock.
    private readonly SemaphoreSlim[] gates = Enumerable.Range(0, 128).Select(_ => new SemaphoreSlim(1)).ToArray();
    private readonly SemaphoreSlim[] sends = Enumerable.Range(0, 128).Select(_ => new SemaphoreSlim(1)).ToArray();
    public SemaphoreSlim Gate(Guid id) => gates[id.GetHashCode() & 127];
    public bool IsCurrent(Guid id, WebSocket socket) =>
        _connections.TryGetValue(id, out var current) && ReferenceEquals(current, socket);
    public void Abort(Guid id)
    {
        if (_connections.TryGetValue(id, out var old)) old.Abort();
    }

    public void Register(Guid machineId, WebSocket socket)
    {
        Abort(machineId);
        _connections[machineId] = socket;
    }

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
        var gate = sends[machineId.GetHashCode() & 127];
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
        deadline.CancelAfter(TimeSpan.FromSeconds(10));
        await gate.WaitAsync(deadline.Token);
        try
        {
            if (IsCurrent(machineId, ws) && ws.State == WebSocketState.Open)
                await ws.SendAsync(bytes, WebSocketMessageType.Text, true, deadline.Token);
        }
        finally { gate.Release(); }
    }
}

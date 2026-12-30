using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using EnterpriseIT.Api.Hubs;
using EnterpriseIT.Application.Features.Remote;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using MediatR;
using Microsoft.AspNetCore.SignalR;

namespace EnterpriseIT.Api.WebSockets;

public class AgentWebSocketHandler(
    IAgentConnectionManager connections,
    IHubContext<MachineHub> machineHub,
    IRemoteSessions remote,
    IServiceScopeFactory scopeFactory,
    IConfiguration config,
    ILogger<AgentWebSocketHandler> logger)
{
    // A picture of a large screen is under 2 MB
    private const int MaxMessageBytes = 8 * 1024 * 1024;

    private readonly TimeSpan heartbeatTimeout = TimeSpan.FromSeconds(Math.Clamp(config.GetValue("Agent:HeartbeatTimeoutSeconds", 90), 3, 3600));

    public async Task HandleAsync(HttpContext context)
    {
        var token = ExtractToken(context);
        if (string.IsNullOrWhiteSpace(token) || token.Length > 500 || token.StartsWith("reset:"))
        {
            context.Response.StatusCode = 401;
            return;
        }

        Machine? machine;
        using (var scope = scopeFactory.CreateScope())
            machine = await scope.ServiceProvider.GetRequiredService<IMachineRepository>().GetByTokenAsync(token, context.RequestAborted);
        if (machine == null) { context.Response.StatusCode = 401; return; }
        if (context.Request.Headers.TryGetValue("X-Agent-Mac", out var mac) &&
            (Machine.NormalizeMac(mac.ToString()) is not string address || address != Machine.NormalizeMac(machine.MacAddress)))
        {
            context.Response.StatusCode = 403;
            return;
        }

        var id = machine.Id;
        var gate = connections.Gate(id);
        WebSocket? ws = null;
        try
        {
            await gate.WaitAsync(context.RequestAborted);
            try
            {
                using var scope = scopeFactory.CreateScope();
                var repo = scope.ServiceProvider.GetRequiredService<IMachineRepository>();
                var current = await repo.GetByIdAsync(id, context.RequestAborted);
                if (current?.MachineToken != token) { context.Response.StatusCode = 401; return; }
                ws = await context.WebSockets.AcceptWebSocketAsync();
                connections.Register(id, ws);
                await EndRemoteAsync(id, null, "The PC reconnected.");
                await MarkOnlineAsync(id, current.Hostname);
            }
            finally { gate.Release(); }

            await ReceiveLoopAsync(ws, machine, context.RequestAborted);
        }
        catch (Exception ex) when (ex is WebSocketException or OperationCanceledException)
        {
            logger.LogInformation("Agent socket closed for {MachineId}", id);
        }
        finally
        {
            if (ws != null)
            {
                await gate.WaitAsync();
                try
                {
                    if (connections.Unregister(id, ws))
                    {
                        try { await MarkOfflineAsync(id); }
                        finally { await EndRemoteAsync(id, null, "The PC went offline."); }
                    }
                }
                finally { gate.Release(); ws.Dispose(); }
            }
        }
    }

    private async Task ReceiveLoopAsync(WebSocket ws, Machine machine, CancellationToken ct)
    {
        var machineId = machine.Id;
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ct);
        deadline.CancelAfter(heartbeatTimeout);
        using var abort = deadline.Token.Register(ws.Abort);
        var buffer = new byte[16 * 1024];

        while (ws.State == WebSocketState.Open)
        {
            WebSocketReceiveResult result;
            using var ms = new MemoryStream();

            do
            {
                result = await ws.ReceiveAsync(buffer, deadline.Token);
                if (result.MessageType == WebSocketMessageType.Close)
                {
                    if (ws.State == WebSocketState.CloseReceived)
                        await ws.CloseOutputAsync(WebSocketCloseStatus.NormalClosure, "acknowledged", CancellationToken.None);
                    return;
                }
                if (ms.Length + result.Count > MaxMessageBytes)
                {
                    await ws.CloseOutputAsync(WebSocketCloseStatus.MessageTooBig, "message too big", CancellationToken.None);
                    return;
                }
                ms.Write(buffer, 0, result.Count);
            }
            while (!result.EndOfMessage);

            if (!connections.IsCurrent(machineId, ws)) return;
            // Binary is always a picture of the screen
            if (result.MessageType == WebSocketMessageType.Binary)
            {
                if (remote.ForMachine(machineId) is { AllowedAt: not null } s)
                    await machineHub.Clients.Client(s.ConnectionId).SendAsync("RemoteFrame", s.Id, ms.ToArray());
                continue;
            }

            var json = Encoding.UTF8.GetString(ms.ToArray());
            var gate = connections.Gate(machineId);
            await gate.WaitAsync(deadline.Token);
            try
            {
                if (!connections.IsCurrent(machineId, ws)) return;
                await HandleMessageAsync(machine, json, deadline);
            }
            finally { gate.Release(); }
        }
    }

    private async Task HandleMessageAsync(Machine machine, string json, CancellationTokenSource deadline)
    {
        var machineId = machine.Id;
        AgentMessage? msg;
        try { msg = JsonSerializer.Deserialize<AgentMessage>(json, JsonSerializerOptions.Web); }
        catch (JsonException) { logger.LogWarning("Invalid agent message from {MachineId}", machineId); return; }

        if (msg is null) return;
        if (msg.MachineId != null && (!Guid.TryParse(msg.MachineId, out var supplied) || supplied != machineId))
        {
            connections.Abort(machineId);
            return;
        }

        switch (msg.Type)
        {
            case "heartbeat":
                await RecordHeartbeatAsync(machineId);
                deadline.CancelAfter(heartbeatTimeout);
                await connections.SendAsync(machineId, new { type = "heartbeatAck", machineId }, deadline.Token);
                break;

            case "startup":
                if (msg.Mac != null && (Machine.NormalizeMac(msg.Mac) is not string mac || mac != Machine.NormalizeMac(machine.MacAddress)))
                {
                    connections.Abort(machineId);
                    return;
                }
                if (Machine.ValidInventory(msg.Hostname ?? machine.Hostname, msg.Os, msg.Cpu, msg.Ram, msg.Ip))
                    await RecordStartupAsync(machineId, msg);
                break;

            case "metrics":
                if (msg.CpuPct is < 0 or > 100 || msg.RamPct is < 0 or > 100 || msg.DiskFreePct is < 0 or > 100 ||
                    msg.DiskGb < 0 || msg.NetUp < 0 || msg.NetDown < 0 ||
                    msg is { CpuPct: null, RamPct: null, DiskGb: null, DiskFreePct: null, NetUp: null, NetDown: null }) return;
                await RecordMetricsAsync(machineId, msg);
                break;

            case "taskResult":
                await RecordTaskResultAsync(machineId, msg);
                break;

            case "remoteAnswer" when msg is { Allowed: true, SessionId: { } sessionId }:
                using (var scope = scopeFactory.CreateScope())
                    await scope.ServiceProvider.GetRequiredService<ISender>().Send(new AllowRemoteCommand(machineId, sessionId));
                break;

            case "remoteAnswer" or "remoteEnded" when msg.SessionId is { } sessionId:
                await EndRemoteAsync(machineId, sessionId, string.IsNullOrWhiteSpace(msg.Reason) ? "Ended at the PC." : msg.Reason[..Math.Min(msg.Reason.Length, 200)]);
                break;

            default:
                logger.LogDebug("Unknown message type '{Type}' from {MachineId}", msg.Type, machineId);
                break;
        }
    }

    private async Task EndRemoteAsync(Guid machineId, Guid? sessionId, string reason)
    {
        using var scope = scopeFactory.CreateScope();
        await scope.ServiceProvider.GetRequiredService<ISender>().Send(new EndRemoteCommand(reason, SessionId: sessionId, MachineId: machineId));
    }

    private async Task RecordHeartbeatAsync(Guid machineId)
    {
        using var scope = scopeFactory.CreateScope();
        var repo = scope.ServiceProvider.GetRequiredService<IMachineRepository>();
        var machine = await repo.GetByIdAsync(machineId);
        if (machine is null) return;
        machine.RecordHeartbeat();
        await repo.SaveChangesAsync();

        await machineHub.Clients.Group($"machine-{machineId}").SendAsync(
            "MachineStatusChanged",
            new { machineId, status = "Online", machine.LastSeenAt });
    }

    private async Task RecordStartupAsync(Guid machineId, AgentMessage msg)
    {
        using var scope = scopeFactory.CreateScope();
        var repo = scope.ServiceProvider.GetRequiredService<IMachineRepository>();
        var machine = await repo.GetByIdAsync(machineId);
        if (machine is null) return;
        machine.RecordStartup(msg.Hostname, msg.Os, msg.Cpu, msg.Ram, msg.Ip);
        await repo.SaveChangesAsync();
        await machineHub.Clients.All.SendAsync("MachineStatusChanged",
            new { machineId, status = "Online", hostname = machine.Hostname, machine.LastSeenAt, inventoryChanged = true });
    }

    private async Task RecordMetricsAsync(Guid machineId, AgentMessage msg)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<Infrastructure.Persistence.AppDbContext>();
        var metric = MachineMetric.Record(machineId, msg.CpuPct, msg.RamPct, msg.DiskGb, msg.DiskFreePct, msg.NetUp, msg.NetDown);
        await db.MachineMetrics.AddAsync(metric);
        await db.SaveChangesAsync();

        await machineHub.Clients.Group($"machine-{machineId}").SendAsync(
            "MetricsUpdated",
            new { machineId, cpuPct = msg.CpuPct, ramPct = msg.RamPct, diskGb = msg.DiskGb, msg.DiskFreePct, netUp = msg.NetUp, netDown = msg.NetDown });
    }

    private async Task RecordTaskResultAsync(Guid machineId, AgentMessage msg)
    {
        if (!Guid.TryParse(msg.TaskId, out var taskId)) return;

        using var scope = scopeFactory.CreateScope();
        var taskRepo = scope.ServiceProvider.GetRequiredService<ITaskRepository>();
        var task = await taskRepo.GetByIdAsync(taskId);
        if (task is null || task.MachineId != machineId || task.IsFinished || task.Action is "assign" or "unassign" or "attach" or "detach") return;

        if (msg.Status == "completed")
            task.Complete(msg.Output);
        else
            task.Fail(msg.Output);

        await taskRepo.SaveChangesAsync();

        await machineHub.Clients.All.SendAsync("TaskCompleted", new
        {
            taskId   = task.Id,
            machineId,
            action   = task.Action,
            status   = task.Status.ToString(),
            output   = task.Output
        });

        logger.LogInformation("Task {TaskId} {Status} on {MachineId}", taskId, task.Status, machineId);
    }

    private async Task MarkOnlineAsync(Guid machineId, string hostname)
    {
        using var scope = scopeFactory.CreateScope();
        var repo = scope.ServiceProvider.GetRequiredService<IMachineRepository>();
        var machine = await repo.GetByIdAsync(machineId);
        if (machine is null) return;
        machine.MarkOnline();
        await repo.SaveChangesAsync();

        await machineHub.Clients.All.SendAsync(
            "MachineStatusChanged",
            new { machineId, status = "Online", hostname });
    }

    private async Task MarkOfflineAsync(Guid machineId)
    {
        using var scope = scopeFactory.CreateScope();
        var repo = scope.ServiceProvider.GetRequiredService<IMachineRepository>();
        var machine = await repo.GetByIdAsync(machineId);
        if (machine is null) return;
        if (machine.Status != Domain.Enums.MachineStatus.Online && !machine.CanRegisterAgain) return;
        machine.MarkOffline();
        await repo.SaveChangesAsync();

        await machineHub.Clients.All.SendAsync(
            "MachineStatusChanged",
            new { machineId, status = "Offline", hostname = machine.Hostname, machine.LastSeenAt });
    }

    private static string? ExtractToken(HttpContext context)
    {
        var auth = context.Request.Headers.Authorization.FirstOrDefault();
        if (auth is not null && auth.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            return auth["Bearer ".Length..].Trim();

        // Older agents use query tokens. New agents send Authorization instead.
        return context.Request.Query["token"].FirstOrDefault();
    }
}

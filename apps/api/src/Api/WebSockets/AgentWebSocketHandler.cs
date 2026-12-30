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
    ILogger<AgentWebSocketHandler> logger)
{
    // A picture of a large screen is under 2 MB
    private const int MaxMessageBytes = 8 * 1024 * 1024;

    public async Task HandleAsync(HttpContext context, WebSocket ws)
    {
        // Authenticate via Bearer token in Authorization header
        var token = ExtractToken(context);
        if (token is null)
        {
            context.Response.StatusCode = 401;
            return;
        }

        Machine? machine;
        using (var scope = scopeFactory.CreateScope())
        {
            var machineRepo = scope.ServiceProvider.GetRequiredService<IMachineRepository>();
            machine = await machineRepo.GetByTokenAsync(token);
        }

        if (machine is null)
        {
            context.Response.StatusCode = 401;
            return;
        }

        connections.Register(machine.Id, ws);
        // A restarted agent knows nothing of a session from before
        await EndRemoteAsync(machine.Id, null, "The PC reconnected.");
        await MarkOnlineAsync(machine.Id, machine.Hostname);
        logger.LogInformation("Agent connected: {Hostname} ({MachineId})", machine.Hostname, machine.Id);

        try
        {
            await ReceiveLoopAsync(ws, machine.Id);
        }
        finally
        {
            if (connections.Unregister(machine.Id, ws))
            {
                await MarkOfflineAsync(machine.Id, machine.Hostname);
                await EndRemoteAsync(machine.Id, null, "The PC went offline.");
            }
            logger.LogInformation("Agent disconnected: {Hostname} ({MachineId})", machine.Hostname, machine.Id);
        }
    }

    private async Task ReceiveLoopAsync(WebSocket ws, Guid machineId)
    {
        var buffer = new byte[16 * 1024];

        while (ws.State == WebSocketState.Open)
        {
            WebSocketReceiveResult result;
            using var ms = new MemoryStream();

            do
            {
                result = await ws.ReceiveAsync(buffer, CancellationToken.None);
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

            // Binary is always a picture of the screen
            if (result.MessageType == WebSocketMessageType.Binary)
            {
                if (remote.ForMachine(machineId) is { AllowedAt: not null } s)
                    await machineHub.Clients.Client(s.ConnectionId).SendAsync("RemoteFrame", s.Id, ms.ToArray());
                continue;
            }

            var json = Encoding.UTF8.GetString(ms.ToArray());
            await HandleMessageAsync(machineId, json);
        }
    }

    private async Task HandleMessageAsync(Guid machineId, string json)
    {
        AgentMessage? msg;
        try { msg = JsonSerializer.Deserialize<AgentMessage>(json, JsonSerializerOptions.Web); }
        catch { logger.LogWarning("Unparseable agent message from {MachineId}: {Json}", machineId, json); return; }

        if (msg is null) return;

        switch (msg.Type)
        {
            case "heartbeat":
                await RecordHeartbeatAsync(machineId);
                break;

            case "startup":
                await RecordStartupAsync(machineId, msg);
                break;

            case "metrics":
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
            new { machineId, status = "Online" });
    }

    private async Task RecordStartupAsync(Guid machineId, AgentMessage msg)
    {
        using var scope = scopeFactory.CreateScope();
        var repo = scope.ServiceProvider.GetRequiredService<IMachineRepository>();
        var machine = await repo.GetByIdAsync(machineId);
        if (machine is null) return;
        machine.MarkOnline(msg.Ip);
        await repo.SaveChangesAsync();

        await machineHub.Clients.Group($"machine-{machineId}").SendAsync(
            "MachineStatusChanged",
            new { machineId, status = "Online" });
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
            new { machineId, cpuPct = msg.CpuPct, ramPct = msg.RamPct, diskGb = msg.DiskGb, netUp = msg.NetUp, netDown = msg.NetDown });
    }

    private async Task RecordTaskResultAsync(Guid machineId, AgentMessage msg)
    {
        if (!Guid.TryParse(msg.TaskId, out var taskId)) return;

        using var scope = scopeFactory.CreateScope();
        var taskRepo = scope.ServiceProvider.GetRequiredService<ITaskRepository>();
        var task = await taskRepo.GetByIdAsync(taskId);
        if (task is null || task.MachineId != machineId || task.IsFinished) return;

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

    private async Task MarkOfflineAsync(Guid machineId, string hostname)
    {
        using var scope = scopeFactory.CreateScope();
        var repo = scope.ServiceProvider.GetRequiredService<IMachineRepository>();
        var machine = await repo.GetByIdAsync(machineId);
        if (machine is null) return;
        machine.MarkOffline();
        await repo.SaveChangesAsync();

        await machineHub.Clients.All.SendAsync(
            "MachineStatusChanged",
            new { machineId, status = "Offline", hostname });
    }

    private static string? ExtractToken(HttpContext context)
    {
        var auth = context.Request.Headers.Authorization.FirstOrDefault();
        if (auth is not null && auth.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            return auth["Bearer ".Length..].Trim();

        // Also accept token via query string for easy testing
        return context.Request.Query["token"].FirstOrDefault();
    }
}

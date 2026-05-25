using EnterpriseIT.Api.Hubs;
using EnterpriseIT.Application.Interfaces;
using Microsoft.AspNetCore.SignalR;

namespace EnterpriseIT.Api.Services;

public class SignalRTaskNotifier(IHubContext<MachineHub> hub) : ITaskNotifier
{
    public Task NotifyTaskStatusUpdatedAsync(
        Guid taskId, Guid machineId, string action, string status, string? output,
        CancellationToken ct = default) =>
        hub.Clients.All.SendAsync("TaskCompleted", new
        {
            taskId,
            machineId,
            action,
            status,
            output,
        }, ct);
}

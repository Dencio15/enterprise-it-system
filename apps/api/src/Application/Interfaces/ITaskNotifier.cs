namespace EnterpriseIT.Application.Interfaces;

public interface ITaskNotifier
{
    Task NotifyTaskStatusUpdatedAsync(
        Guid taskId, Guid machineId, string action, string status, string? output,
        CancellationToken ct = default);
}

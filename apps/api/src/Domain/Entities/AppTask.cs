using EnterpriseIT.Domain.Enums;

namespace EnterpriseIT.Domain.Entities;

public class AppTask
{
    public Guid Id { get; private set; }
    public Guid MachineId { get; private set; }
    public string Action { get; private set; } = default!;
    public Enums.TaskStatus Status { get; private set; }
    public string? Payload { get; private set; }
    public string? Output { get; private set; }
    public Guid? CreatedById { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public Machine Machine { get; private set; } = default!;
    public User? CreatedBy { get; private set; }

    private AppTask() { }

    public static AppTask Create(Guid machineId, string action, string? payload, Guid? createdById)
    {
        return new AppTask
        {
            Id = Guid.NewGuid(),
            MachineId = machineId,
            Action = action,
            Status = Enums.TaskStatus.Pending,
            Payload = payload,
            CreatedById = createdById,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
    }

    public bool IsFinished => Status is not (Enums.TaskStatus.Pending or Enums.TaskStatus.Running);

    public void Cancel(string? output = null)
    {
        Status = Enums.TaskStatus.Cancelled;
        Output = output;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void MarkRunning()
    {
        Status = Enums.TaskStatus.Running;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void Complete(string? output = null)
    {
        Status = Enums.TaskStatus.Completed;
        Output = output;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void Fail(string? output = null)
    {
        Status = Enums.TaskStatus.Failed;
        Output = output;
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}

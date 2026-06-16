namespace EnterpriseIT.Domain.Entities;

public class Form
{
    public Guid Id { get; private set; }
    public string Type { get; private set; } = default!;
    public string Title { get; private set; } = default!;
    public string Status { get; private set; } = default!;
    public string Payload { get; private set; } = default!;
    public Guid? EmployeeId { get; private set; }
    public Guid CreatedBy { get; private set; }
    public string? ApprovalNote { get; private set; }
    public string? ApprovedByName { get; private set; }
    public DateTimeOffset? RequestedAt { get; private set; }
    public DateTimeOffset? DecidedAt { get; private set; }
    public DateTimeOffset? CompletedAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public Employee? Employee { get; private set; }

    private Form() { }

    public static Form Create(string type, string title, string payload, Guid? employeeId, Guid createdBy)
    {
        return new Form
        {
            Id = Guid.NewGuid(),
            Type = type,
            Title = title,
            Status = "Draft",
            Payload = payload,
            EmployeeId = employeeId,
            CreatedBy = createdBy,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
    }

    public void SubmitForApproval()
    {
        Status = "PendingApproval";
        RequestedAt = DateTimeOffset.UtcNow;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void Approve(string? note, string? approvedByName = null)
    {
        Status = "Approved";
        ApprovalNote = note;
        ApprovedByName = approvedByName;
        DecidedAt = DateTimeOffset.UtcNow;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void Reject(string? note)
    {
        Status = "Rejected";
        ApprovalNote = note;
        DecidedAt = DateTimeOffset.UtcNow;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void Complete()
    {
        Status = "Completed";
        CompletedAt = DateTimeOffset.UtcNow;
        UpdatedAt = DateTimeOffset.UtcNow;
    }

    public void UpdateDraft(string title, string payload, Guid? employeeId)
    {
        Title = title;
        Payload = payload;
        EmployeeId = employeeId;
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}

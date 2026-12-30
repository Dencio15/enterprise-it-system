namespace EnterpriseIT.Domain.Entities;

public enum TicketStatus { Open, InProgress, Resolved }

/// <summary>Someone's request for help from IT.</summary>
public class Ticket
{
    public static readonly string[] Categories = ["Headset", "PC", "Network", "Software", "Account", "Other"];

    public Guid Id { get; private set; }
    /// <summary>The short number people say out loud. The database counts it.</summary>
    public int Number { get; private set; }
    public string Title { get; private set; } = default!;
    public string? Details { get; private set; }
    public string Category { get; private set; } = default!;
    /// <summary>The person cannot work until this is fixed.</summary>
    public bool Urgent { get; private set; }
    public TicketStatus Status { get; private set; }
    public string? Resolution { get; private set; }
    public Guid CreatedById { get; private set; }
    public Guid? MachineId { get; private set; }
    public Guid? AssignedToId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public User CreatedBy { get; private set; } = default!;
    public User? AssignedTo { get; private set; }
    public Machine? Machine { get; private set; }

    private Ticket() { }

    public static Ticket Create(string title, string? details, string category, bool urgent, Guid createdById, Guid? machineId)
    {
        var now = DateTimeOffset.UtcNow;
        return new Ticket
        {
            Id = Guid.NewGuid(), Title = title, Details = details, Category = category, Urgent = urgent,
            CreatedById = createdById, MachineId = machineId, CreatedAt = now, UpdatedAt = now,
        };
    }

    public void Take(Guid userId) => Change(TicketStatus.InProgress, userId, null);
    public void Resolve(Guid userId, string resolution) => Change(TicketStatus.Resolved, userId, resolution);
    public void Reopen() => Change(TicketStatus.Open, null, null);

    private void Change(TicketStatus status, Guid? assignedTo, string? resolution)
    {
        Status = status;
        AssignedToId = assignedTo;
        Resolution = resolution;
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}

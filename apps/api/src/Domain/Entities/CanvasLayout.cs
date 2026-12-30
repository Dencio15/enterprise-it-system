namespace EnterpriseIT.Domain.Entities;

public class CanvasLayout
{
    public Guid Id { get; private set; }
    public string Department { get; private set; } = default!;
    public int Floor { get; private set; }
    public string LayoutJson { get; private set; } = "{}";
    public DateTimeOffset UpdatedAt { get; private set; }

    private CanvasLayout() { }

    public static CanvasLayout Create(string department, int floor)
    {
        return new CanvasLayout
        {
            Id = Guid.NewGuid(),
            Department = department,
            Floor = floor,
            LayoutJson = "{\"rooms\":[]}",
            UpdatedAt = Now()
        };
    }

    public void UpdateLayout(string layoutJson, DateTimeOffset clientUpdatedAt)
    {
        if (UpdatedAt != clientUpdatedAt)
            throw new InvalidOperationException("Canvas layout has been modified by another user. Please refresh.");

        LayoutJson = layoutJson;
        var now = Now();
        UpdatedAt = now > UpdatedAt ? now : UpdatedAt.AddTicks(TimeSpan.TicksPerMicrosecond);
    }

    /// <summary>Cut to microseconds, which is all PostgreSQL keeps. Otherwise the value we return never matches the stored one.</summary>
    private static DateTimeOffset Now()
    {
        var now = DateTimeOffset.UtcNow;
        return now.AddTicks(-(now.Ticks % TimeSpan.TicksPerMicrosecond));
    }
}

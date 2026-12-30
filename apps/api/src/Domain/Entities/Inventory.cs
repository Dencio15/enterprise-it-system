namespace EnterpriseIT.Domain.Entities;

public class Inventory
{
    public Guid Id { get; private set; }
    public string Name { get; private set; } = default!;
    public string? Type { get; private set; }
    public string? SerialNumber { get; private set; }
    public Guid? AssignedMachineId { get; private set; }
    public DateTimeOffset? AssignedAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public Machine? AssignedMachine { get; private set; }

    /// <summary>"monitor", "mouse" and so on, or null for items without a limit per PC.</summary>
    public string? Kind => WorkstationKit.KindOf(Type, Name);

    private Inventory() { }

    public static Inventory Create(string name, string? type, string? serialNumber)
    {
        return new Inventory
        {
            Id = Guid.NewGuid(),
            Name = name,
            Type = type,
            SerialNumber = serialNumber,
            CreatedAt = DateTimeOffset.UtcNow
        };
    }

    public void UpdateDetails(string name, string? type, string? serialNumber)
    {
        Name = name;
        Type = type;
        SerialNumber = serialNumber;
    }

    public void AssignToMachine(Guid machineId)
    {
        AssignedMachineId = machineId;
        AssignedAt = DateTimeOffset.UtcNow;
    }

    public void Unassign()
    {
        AssignedMachineId = null;
        AssignedAt = null;
    }
}

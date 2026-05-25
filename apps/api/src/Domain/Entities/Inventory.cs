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

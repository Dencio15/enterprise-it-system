namespace EnterpriseIT.Domain.Entities;

public class Inventory
{
    public Guid Id { get; private set; }
    public string Name { get; private set; } = default!;
    public string? Type { get; private set; }
    public string? SerialNumber { get; private set; }
    public string? Status { get; private set; }
    public string? Condition { get; private set; }
    public string? Vendor { get; private set; }
    public decimal? PurchasePrice { get; private set; }
    public DateOnly? PurchaseDate { get; private set; }
    public DateOnly? WarrantyExpiresAt { get; private set; }
    public string? Notes { get; private set; }

    public Guid? AssignedMachineId { get; private set; }
    public DateTimeOffset? AssignedAt { get; private set; }

    public Guid? AssignedEmployeeId { get; private set; }
    public DateTimeOffset? AssignedToEmployeeAt { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public Machine? AssignedMachine { get; private set; }
    public Employee? AssignedEmployee { get; private set; }

    private Inventory() { }

    public static Inventory Create(
        string name, string? type, string? serialNumber,
        string? status = null, string? condition = null,
        string? vendor = null, decimal? purchasePrice = null,
        DateOnly? purchaseDate = null, DateOnly? warrantyExpiresAt = null,
        string? notes = null)
    {
        return new Inventory
        {
            Id = Guid.NewGuid(),
            Name = name,
            Type = type,
            SerialNumber = serialNumber,
            Status = status,
            Condition = condition,
            Vendor = vendor,
            PurchasePrice = purchasePrice,
            PurchaseDate = purchaseDate,
            WarrantyExpiresAt = warrantyExpiresAt,
            Notes = notes,
            CreatedAt = DateTimeOffset.UtcNow
        };
    }

    public void UpdateDetails(
        string name, string? type, string? serialNumber,
        string? status, string? condition,
        string? vendor, decimal? purchasePrice,
        DateOnly? purchaseDate, DateOnly? warrantyExpiresAt,
        string? notes)
    {
        Name = name;
        Type = type;
        SerialNumber = serialNumber;
        Status = status;
        Condition = condition;
        Vendor = vendor;
        PurchasePrice = purchasePrice;
        PurchaseDate = purchaseDate;
        WarrantyExpiresAt = warrantyExpiresAt;
        Notes = notes;
    }

    public void AssignToMachine(Guid machineId)
    {
        AssignedMachineId = machineId;
        AssignedAt = DateTimeOffset.UtcNow;
        AssignedEmployeeId = null;
        AssignedToEmployeeAt = null;
    }

    public void AssignToEmployee(Guid employeeId)
    {
        AssignedEmployeeId = employeeId;
        AssignedToEmployeeAt = DateTimeOffset.UtcNow;
        AssignedMachineId = null;
        AssignedAt = null;
    }

    public void Unassign()
    {
        AssignedMachineId = null;
        AssignedAt = null;
        AssignedEmployeeId = null;
        AssignedToEmployeeAt = null;
    }
}

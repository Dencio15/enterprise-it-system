namespace EnterpriseIT.Application.DTOs.Inventory;

public record InventoryDto(
    Guid Id,
    string Name,
    string? Type,
    string? SerialNumber,
    Guid? AssignedMachineId,
    DateTimeOffset? AssignedAt,
    DateTimeOffset CreatedAt);

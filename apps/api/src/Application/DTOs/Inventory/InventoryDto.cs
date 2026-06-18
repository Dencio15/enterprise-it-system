namespace EnterpriseIT.Application.DTOs.Inventory;

public record InventoryDto(
    Guid Id,
    string Name,
    string? Type,
    string? SerialNumber,
    string? Status,
    string? Condition,
    string? Vendor,
    decimal? PurchasePrice,
    DateOnly? PurchaseDate,
    DateOnly? WarrantyExpiresAt,
    string? Notes,
    Guid? AssignedMachineId,
    DateTimeOffset? AssignedAt,
    Guid? AssignedEmployeeId,
    string? AssignedEmployeeName,
    DateTimeOffset? AssignedToEmployeeAt,
    DateTimeOffset CreatedAt);

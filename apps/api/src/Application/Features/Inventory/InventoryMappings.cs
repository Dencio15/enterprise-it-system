using EnterpriseIT.Application.DTOs.Inventory;
using InventoryEntity = EnterpriseIT.Domain.Entities.Inventory;

namespace EnterpriseIT.Application.Features.Inventory;

internal static class InventoryMappings
{
    internal static InventoryDto ToDto(this InventoryEntity i) => new(
        i.Id, i.Name, i.Type, i.SerialNumber,
        i.Status, i.Condition, i.Vendor, i.PurchasePrice,
        i.PurchaseDate, i.WarrantyExpiresAt, i.Notes,
        i.AssignedMachineId, i.AssignedAt,
        i.AssignedEmployeeId, i.AssignedEmployee?.Name,
        i.AssignedToEmployeeAt,
        i.CreatedAt);
}

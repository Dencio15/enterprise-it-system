using EnterpriseIT.Application.DTOs.Inventory;
using EnterpriseIT.Application.Features.Inventory;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.Update;

public class UpdateInventoryCommandHandler(IInventoryRepository repo, IAuditService audit)
    : IRequestHandler<UpdateInventoryCommand, Result<InventoryDto>>
{
    public async Task<Result<InventoryDto>> Handle(UpdateInventoryCommand request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return Result.Fail<InventoryDto>("Name is required.");

        var item = await repo.GetByIdAsync(request.Id, ct);
        if (item is null)
            return Result.Fail<InventoryDto>("Item not found.");

        item.UpdateDetails(
            request.Name.Trim(), request.Type?.Trim(), request.SerialNumber?.Trim(),
            request.Status?.Trim(), request.Condition?.Trim(),
            request.Vendor?.Trim(), request.PurchasePrice,
            request.PurchaseDate, request.WarrantyExpiresAt,
            request.Notes?.Trim());

        if (request.AssignedMachineId.HasValue)
            item.AssignToMachine(request.AssignedMachineId.Value);
        else if (request.AssignedEmployeeId.HasValue)
            item.AssignToEmployee(request.AssignedEmployeeId.Value);
        else
            item.Unassign();

        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Inventory", "Updated", item.Id, null, $"name={item.Name}", ct);

        return Result.Ok(item.ToDto());
    }
}

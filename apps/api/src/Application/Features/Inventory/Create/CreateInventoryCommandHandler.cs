using EnterpriseIT.Application.DTOs.Inventory;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Application.Features.Inventory;
using InventoryEntity = EnterpriseIT.Domain.Entities.Inventory;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.Create;

public class CreateInventoryCommandHandler(IInventoryRepository repo, IAuditService audit)
    : IRequestHandler<CreateInventoryCommand, Result<InventoryDto>>
{
    public async Task<Result<InventoryDto>> Handle(CreateInventoryCommand request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return Result.Fail<InventoryDto>("Name is required.");

        var item = InventoryEntity.Create(
            request.Name.Trim(), request.Type?.Trim(), request.SerialNumber?.Trim(),
            request.Status?.Trim(), request.Condition?.Trim(),
            request.Vendor?.Trim(), request.PurchasePrice,
            request.PurchaseDate, request.WarrantyExpiresAt,
            request.Notes?.Trim());

        if (request.AssignedMachineId.HasValue)
            item.AssignToMachine(request.AssignedMachineId.Value);
        else if (request.AssignedEmployeeId.HasValue)
            item.AssignToEmployee(request.AssignedEmployeeId.Value);

        await repo.AddAsync(item, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Inventory", "Created", item.Id, null, $"name={item.Name}", ct);

        return Result.Ok(item.ToDto());
    }
}

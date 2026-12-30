using EnterpriseIT.Application.DTOs.Inventory;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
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
        if (!string.IsNullOrWhiteSpace(request.SerialNumber) && await repo.SerialExistsAsync(request.SerialNumber.Trim(), request.Id, ct))
            return Result.Fail<InventoryDto>("Another item already has this serial number.");

        var item = await repo.GetByIdAsync(request.Id, ct);
        if (item is null)
            return Result.Fail<InventoryDto>("Item not found.");

        var kind = WorkstationKit.KindOf(request.Type, request.Name);
        if (item.AssignedMachineId is { } pc && kind != item.Kind)
        {
            var others = (await repo.GetByMachineAsync(pc, ct)).Where(i => i.Id != item.Id).Select(i => i.Kind);
            if (WorkstationKit.Problem(kind, others, "Its PC") is { } full) return Result.Fail<InventoryDto>(full);
        }

        item.UpdateDetails(request.Name.Trim(), request.Type?.Trim(), request.SerialNumber?.Trim());
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Inventory.Updated", "Inventory", item.Id, null, $"name={item.Name}", ct);

        return Result.Ok(new InventoryDto(item.Id, item.Name, item.Type, item.SerialNumber, item.AssignedMachineId, item.AssignedAt, item.CreatedAt));
    }
}

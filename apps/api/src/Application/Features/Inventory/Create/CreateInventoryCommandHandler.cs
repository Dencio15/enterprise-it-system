using EnterpriseIT.Application.DTOs.Inventory;
using EnterpriseIT.Application.Interfaces;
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
        if (!string.IsNullOrWhiteSpace(request.SerialNumber) && await repo.SerialExistsAsync(request.SerialNumber.Trim(), null, ct))
            return Result.Fail<InventoryDto>("Another item already has this serial number.");

        var item = InventoryEntity.Create(request.Name.Trim(), request.Type?.Trim(), request.SerialNumber?.Trim());
        await repo.AddAsync(item, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Inventory.Created", "Inventory", item.Id, null, $"name={item.Name}", ct);

        return Result.Ok(new InventoryDto(item.Id, item.Name, item.Type, item.SerialNumber, item.AssignedMachineId, item.AssignedAt, item.CreatedAt));
    }
}

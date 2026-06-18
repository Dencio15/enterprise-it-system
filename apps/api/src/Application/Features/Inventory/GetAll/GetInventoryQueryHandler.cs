using EnterpriseIT.Application.DTOs.Inventory;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.GetAll;

public class GetInventoryQueryHandler(IInventoryRepository repo)
    : IRequestHandler<GetInventoryQuery, Result<IReadOnlyList<InventoryDto>>>
{
    public async Task<Result<IReadOnlyList<InventoryDto>>> Handle(
        GetInventoryQuery request, CancellationToken ct)
    {
        var items = await repo.GetAllAsync(ct);
        var dtos = items.Select(i => i.ToDto()).ToList();
        return Result.Ok<IReadOnlyList<InventoryDto>>(dtos);
    }
}

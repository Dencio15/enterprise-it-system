using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.Delete;

public class DeleteInventoryCommandHandler(IInventoryRepository repo, IAuditService audit)
    : IRequestHandler<DeleteInventoryCommand, Result>
{
    public async Task<Result> Handle(DeleteInventoryCommand request, CancellationToken ct)
    {
        var item = await repo.GetByIdAsync(request.Id, ct);
        if (item is null)
            return Result.Fail("Item not found.");

        await repo.DeleteAsync(item, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Inventory.Deleted", "Inventory", item.Id, null, $"name={item.Name}", ct);

        return Result.Ok();
    }
}

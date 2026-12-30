using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.AssignMachine;

/// <summary>Links an item to a PC, or frees it when MachineId is null.</summary>
public record AssignInventoryCommand(Guid ItemId, Guid? MachineId) : IRequest<Result>;

public class AssignInventoryCommandHandler(IInventoryRepository repo, IMachineRepository machines, IAuditService audit)
    : IRequestHandler<AssignInventoryCommand, Result>
{
    public async Task<Result> Handle(AssignInventoryCommand request, CancellationToken ct)
    {
        var item = await repo.GetByIdAsync(request.ItemId, ct);
        if (item is null) return Result.Fail("Item not found.");

        string to = "nobody";
        if (request.MachineId is { } machineId)
        {
            var machine = await machines.GetByIdAsync(machineId, ct);
            if (machine is null) return Result.Fail("PC not found.");
            var others = (await repo.GetByMachineAsync(machineId, ct)).Where(i => i.Id != item.Id).Select(i => i.Kind);
            if (WorkstationKit.Problem(item.Kind, others, machine.Hostname) is { } full) return Result.Fail(full);
            item.AssignToMachine(machineId);
            to = machine.Hostname;
        }
        else item.Unassign();

        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Inventory.Assigned", "Inventory", item.Id, details: $"name={item.Name} to={to}", ct: ct);
        return Result.Ok();
    }
}

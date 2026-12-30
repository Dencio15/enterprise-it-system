using System.Text.Json;
using EnterpriseIT.Application.DTOs.Tasks;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Inventory.Move;

/// <summary>Creates the task to bring an item to a PC, or to take it away when MachineId is null.</summary>
public record RequestItemMoveCommand(Guid ItemId, Guid? MachineId, string? Reason) : IRequest<Result<TaskDto>>;

public class RequestItemMoveCommandHandler(
    IInventoryRepository items, IMachineRepository machines, ITaskRepository tasks, ICurrentUser caller, IAuditService audit)
    : IRequestHandler<RequestItemMoveCommand, Result<TaskDto>>
{
    public async Task<Result<TaskDto>> Handle(RequestItemMoveCommand request, CancellationToken ct)
    {
        var item = await items.GetByIdAsync(request.ItemId, ct);
        if (item is null) return Result.Fail("Item not found.");
        if (request.MachineId == item.AssignedMachineId)
            return Result.Fail(request.MachineId is null ? "This item is not attached to a PC." : "This item is already attached to that PC.");
        if (request.Reason?.Length > 500) return Result.Fail("Keep the reason under 500 characters.");
        if (await tasks.HasOpenItemMoveAsync(item.Id, ct))
            return Result.Fail("This item already has an open task. Complete or cancel that one first.");

        var machine = await machines.GetByIdAsync((request.MachineId ?? item.AssignedMachineId)!.Value, ct);
        if (machine is null) return Result.Fail("PC not found.");

        if (request.MachineId is not null)
        {
            // Counts what is on its way too, and leaves out what is being taken away, so a broken mouse can be swapped
            var kinds = (await items.GetByMachineAsync(machine.Id, ct)).ToDictionary(i => i.Id, i => i.Kind);
            foreach (var open in await tasks.GetOpenItemMovesAsync(machine.Id, ct))
            {
                if (ItemMove.Read(open) is not { } move) continue;
                if (open.Action == ItemMove.Detach) kinds.Remove(move.ItemId);
                else if (await items.GetByIdAsync(move.ItemId, ct) is { } coming) kinds[coming.Id] = coming.Kind;
            }
            if (WorkstationKit.Problem(item.Kind, kinds.Values, machine.Hostname) is { } full) return Result.Fail(full);
        }

        var payload = JsonSerializer.Serialize(
            new ItemMovePayload(item.Id, item.Name, machine.Hostname, string.IsNullOrWhiteSpace(request.Reason) ? null : request.Reason.Trim()), JsonSerializerOptions.Web);
        var task = AppTask.Create(machine.Id, request.MachineId is null ? ItemMove.Detach : ItemMove.Attach, payload, caller.Id);
        await tasks.AddAsync(task, ct);
        await tasks.SaveChangesAsync(ct);
        await audit.LogAsync("TaskDispatched", "AppTask", task.Id, details: $"action={task.Action} machine={machine.Hostname} item={item.Name}", ct: ct);

        return Result.Ok(new TaskDto(task.Id, task.MachineId, machine.Hostname, task.Action, task.Payload, task.Status.ToString(), task.Output, task.CreatedAt, task.UpdatedAt));
    }
}

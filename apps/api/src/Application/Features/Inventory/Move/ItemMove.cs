using System.Text.Json;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Features.Inventory.Move;

/// <summary>What an attach or detach task carries. The names are copies, so old tasks stay readable.</summary>
public record ItemMovePayload(Guid ItemId, string ItemName, string MachineName, string? Reason);

/// <summary>The item only changes PC when someone marks the task complete: a person has to carry it.</summary>
public static class ItemMove
{
    public const string Attach = "attach";
    public const string Detach = "detach";
    public static bool Is(string action) => action is Attach or Detach;

    public static ItemMovePayload? Read(AppTask task)
    {
        try { return JsonSerializer.Deserialize<ItemMovePayload>(task.Payload ?? "null", JsonSerializerOptions.Web); }
        catch (JsonException) { return null; }
    }

    /// <summary>Changes the item but does not save, so it is stored together with the finished task. Returns what is wrong, if anything.</summary>
    public static async Task<(string? Problem, string? Audit, Guid ItemId)> ApplyAsync(AppTask task, IInventoryRepository items, CancellationToken ct)
    {
        var move = Read(task);
        if (move is null) return ("This task does not say which item to move. Cancel it.", null, default);

        var item = await items.GetByIdAsync(move.ItemId, ct);
        if (item is null) return ("This item was deleted. Cancel the task.", null, default);

        if (task.Action == Attach)
        {
            // shortcut: two people finishing two tasks in the same moment can go one over, add a lock if that ever happens
            var others = (await items.GetByMachineAsync(task.MachineId, ct)).Where(i => i.Id != item.Id).Select(i => i.Kind);
            if (WorkstationKit.Problem(item.Kind, others, move.MachineName) is { } full) return (full, null, default);
            item.AssignToMachine(task.MachineId);
        }
        else if (item.AssignedMachineId == task.MachineId) item.Unassign();
        else return ("The item is no longer on this PC. Cancel the task.", null, default);
        return (null, $"name={item.Name} to={(task.Action == Attach ? move.MachineName : "nobody")}", item.Id);
    }
}

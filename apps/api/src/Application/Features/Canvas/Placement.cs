using System.Text.Json;
using System.Text.Json.Nodes;
using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Features.Canvas;

// A plan edit may change geometry. Only completion of a placement task changes occupants.
public static class Placement
{
    private static Dictionary<string, JsonObject> Slots(JsonNode? plan)
    {
        var slots = new Dictionary<string, JsonObject>();
        if (plan?["rooms"] is not JsonArray rooms) throw new JsonException();
        foreach (var room in rooms)
        {
            if (room?["slots"] is not JsonArray desks) throw new JsonException();
            foreach (var desk in desks)
            {
                var id = desk?["id"]?.GetValue<string>();
                if (string.IsNullOrWhiteSpace(id) || !slots.TryAdd(id, desk!.AsObject()))
                    throw new JsonException();
                _ = Occupant(desk);
            }
        }
        return slots;
    }

    private static Guid? Occupant(JsonNode slot) =>
        slot["machineId"] is { } id ? id.GetValue<Guid>() : null;

    public static bool SameAssignments(string before, string after)
    {
        try
        {
            var old = Slots(JsonNode.Parse(before));
            var next = Slots(JsonNode.Parse(after));
            return old.Keys.Union(next.Keys).All(key =>
                (old.TryGetValue(key, out var a) ? Occupant(a) : null) ==
                (next.TryGetValue(key, out var b) ? Occupant(b) : null));
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException or FormatException or ArgumentException)
        {
            return false;
        }
    }

    // Validate everything before changing either slot. Pending indicators exist only in the UI.
    public static string? Check(AppTask task, IReadOnlyList<CanvasLayout> layouts, bool apply)
    {
        try
        {
            var p = JsonNode.Parse(task.Payload ?? "null")?.AsObject() ?? throw new JsonException();
            var layoutId = p["layoutId"]?.GetValue<Guid>() ?? throw new JsonException();
            var dest = p["slotId"]?.GetValue<string>() ?? throw new JsonException();
            var source = p["sourceSlotId"]?.GetValue<string>();
            var displaced = p["displacedMachineId"]?.GetValue<Guid>();
            if (p["machineId"] is { } machine && machine.GetValue<Guid>() != task.MachineId)
                return "The task identifies a different PC.";
            var layout = layouts.FirstOrDefault(l => l.Id == layoutId);
            if (layout is null) return "The floor plan was deleted.";
            var plan = JsonNode.Parse(layout.LayoutJson)!;
            var slots = Slots(plan);
            if (!slots.TryGetValue(dest, out var target)) return "The destination desk no longer exists.";

            if (task.Action == "unassign")
            {
                if (source != null || displaced != null || Occupant(target) != task.MachineId)
                    return "The desk no longer holds this PC.";
                if (apply) target["machineId"] = null;
            }
            else
            {
                if (source == dest || displaced == task.MachineId || Occupant(target) != displaced)
                    return "The destination occupant changed.";
                if (source != null && (!slots.TryGetValue(source, out var origin) || Occupant(origin) != task.MachineId))
                    return "The original desk is missing or its occupant changed.";
                if (slots.Any(s => s.Key != source && Occupant(s.Value) == task.MachineId) ||
                    layouts.Any(l => l.Id != layoutId && Slots(JsonNode.Parse(l.LayoutJson)).Values.Any(s => Occupant(s) == task.MachineId)))
                    return "This PC is already placed elsewhere.";
                if (apply)
                {
                    target["machineId"] = task.MachineId.ToString();
                    if (source != null) slots[source]["machineId"] = null;
                }
            }
            if (apply) layout.UpdateLayout(plan.ToJsonString(), layout.UpdatedAt);
            return null;
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException or FormatException or ArgumentException)
        {
            return "Invalid task or plan data. Check desk IDs and PC assignments.";
        }
    }
}

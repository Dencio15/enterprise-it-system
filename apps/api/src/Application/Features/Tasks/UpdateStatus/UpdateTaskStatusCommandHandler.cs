using System.Text.Json;
using System.Text.Json.Serialization;
using EnterpriseIT.Application.DTOs.Tasks;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.UpdateStatus;

public class UpdateTaskStatusCommandHandler(
    ITaskRepository taskRepo,
    ICanvasRepository canvasRepo,
    IAuditService audit,
    ITaskNotifier notifier) : IRequestHandler<UpdateTaskStatusCommand, Result<TaskDto>>
{
    public async Task<Result<TaskDto>> Handle(UpdateTaskStatusCommand request, CancellationToken ct)
    {
        var task = await taskRepo.GetByIdAsync(request.TaskId, ct);
        if (task is null)
            return Result.Fail<TaskDto>("Task not found.");

        if (task.IsFinished)
            return Result.Fail<TaskDto>("This task is already finished.");

        switch (request.Status.ToLower())
        {
            case "completed": task.Complete(request.Output); break;
            case "failed":    task.Fail(request.Output);    break;
            case "cancelled": task.Cancel(request.Output);  break;
            default: return Result.Fail<TaskDto>("Status must be 'completed', 'failed' or 'cancelled'.");
        }

        if (task.Action == "assign" && task.Payload is not null)
        {
            if (task.Status == Domain.Enums.TaskStatus.Completed)
                await PersistAssignmentAsync(task, ct);
            else
                await RevertAssignmentAsync(task, ct);
        }

        if (task.Action == "unassign" && task.Payload is not null)
        {
            if (task.Status == Domain.Enums.TaskStatus.Completed)
                await PersistUnassignAsync(task, ct);
            else
                await RevertUnassignAsync(task, ct);
        }

        await taskRepo.SaveChangesAsync(ct);
        await audit.LogAsync("TaskStatusUpdated", "AppTask", task.Id, request.UpdatedById,
            $"status={task.Status}", ct);

        await notifier.NotifyTaskStatusUpdatedAsync(
            task.Id, task.MachineId, task.Action, task.Status.ToString(), task.Output, ct);

        return Result.Ok(new TaskDto(task.Id, task.MachineId, null, task.Action, task.Payload,
            task.Status.ToString(), task.Output, task.CreatedAt, task.UpdatedAt));
    }

    private static readonly JsonSerializerOptions _camelCase = new()
    {
        PropertyNamingPolicy        = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
    };

    private async Task PersistAssignmentAsync(Domain.Entities.AppTask task, CancellationToken ct)
    {
        try
        {
            using var doc = JsonDocument.Parse(task.Payload!);
            var root = doc.RootElement;
            if (!root.TryGetProperty("layoutId", out var layoutIdEl) ||
                !root.TryGetProperty("slotId",   out var slotIdEl))
                return;

            if (!Guid.TryParse(layoutIdEl.GetString(), out var layoutId)) return;
            var slotId = slotIdEl.GetString();

            var layout = await canvasRepo.GetByIdAsync(layoutId, ct);
            if (layout is null) return;

            // Parse layout JSON (camelCase from frontend), set machineId on the matching slot
            var layoutData = JsonSerializer.Deserialize<CanvasData>(layout.LayoutJson, _camelCase);
            if (layoutData?.Rooms is null) return;

            foreach (var room in layoutData.Rooms)
            {
                var slot = room.Slots?.FirstOrDefault(s => s.Id == slotId);
                if (slot is null) continue;
                slot.MachineId = task.MachineId.ToString();
                break;
            }

            // If this is a move, clear the source slot
            if (root.TryGetProperty("sourceSlotId", out var srcSlotEl))
            {
                var srcSlotId = srcSlotEl.GetString();
                foreach (var room in layoutData.Rooms)
                {
                    var srcSlot = room.Slots?.FirstOrDefault(s => s.Id == srcSlotId);
                    if (srcSlot is null) continue;
                    srcSlot.MachineId = null;
                    break;
                }
            }

            var newJson = JsonSerializer.Serialize(layoutData, _camelCase);
            layout.UpdateLayout(newJson, layout.UpdatedAt);
            await canvasRepo.SaveChangesAsync(ct);
        }
        catch
        {
            // Don't fail the status update if canvas sync fails
        }
    }

    private async Task RevertAssignmentAsync(Domain.Entities.AppTask task, CancellationToken ct)
    {
        try
        {
            using var doc = JsonDocument.Parse(task.Payload!);
            var root = doc.RootElement;
            if (!root.TryGetProperty("layoutId", out var layoutIdEl) ||
                !root.TryGetProperty("slotId",   out var slotIdEl))
                return;

            if (!Guid.TryParse(layoutIdEl.GetString(), out var layoutId)) return;
            var slotId = slotIdEl.GetString();

            var layout = await canvasRepo.GetByIdAsync(layoutId, ct);
            if (layout is null) return;

            var layoutData = JsonSerializer.Deserialize<CanvasData>(layout.LayoutJson, _camelCase);
            if (layoutData?.Rooms is null) return;

            // Restore destination slot: null for a simple assign, or the displaced machine for a swap
            var displacedId = root.TryGetProperty("displacedMachineId", out var dispEl) ? dispEl.GetString() : null;
            foreach (var room in layoutData.Rooms)
            {
                var slot = room.Slots?.FirstOrDefault(s => s.Id == slotId);
                if (slot is null) continue;
                slot.MachineId = displacedId;
                break;
            }

            // Restore source slot if it was a move/swap (put the machine back where it came from)
            if (root.TryGetProperty("sourceSlotId", out var srcSlotEl))
            {
                var srcSlotId = srcSlotEl.GetString();
                foreach (var room in layoutData.Rooms)
                {
                    var srcSlot = room.Slots?.FirstOrDefault(s => s.Id == srcSlotId);
                    if (srcSlot is null) continue;
                    srcSlot.MachineId = task.MachineId.ToString();
                    break;
                }
            }

            var newJson = JsonSerializer.Serialize(layoutData, _camelCase);
            layout.UpdateLayout(newJson, layout.UpdatedAt);
            await canvasRepo.SaveChangesAsync(ct);
        }
        catch
        {
            // Don't fail the status update if canvas revert fails
        }
    }

    /// <summary>
    /// The frontend owns the plan format. These classes only read what assignments need;
    /// everything else must survive the rewrite, so unknown fields are carried along.
    /// </summary>
    private abstract class PlanNode
    {
        [JsonExtensionData]
        public Dictionary<string, JsonElement>? Other { get; set; }
    }

    private sealed class CanvasData : PlanNode
    {
        public List<RoomData>? Rooms { get; set; }
        public List<DecorationData>? Decorations { get; set; }
    }

    private sealed class DecorationData : PlanNode
    {
        public string? Id { get; set; }
        public string? Type { get; set; }
        public double X { get; set; }
        public double Y { get; set; }
        public double Width { get; set; }
        public double Height { get; set; }
        public double? Rotation { get; set; }
        public string? Color { get; set; }
        public string? Label { get; set; }
    }

    private sealed class RoomData : PlanNode
    {
        public string? Id { get; set; }
        public string? Name { get; set; }
        public double X { get; set; }
        public double Y { get; set; }
        public double Width { get; set; }
        public double Height { get; set; }
        public string? Color { get; set; }
        public string? Orientation { get; set; }
        public List<SlotData>? Slots { get; set; }
    }

    private sealed class SlotData : PlanNode
    {
        public string? Id { get; set; }
        public double X { get; set; }
        public double Y { get; set; }
        public string? MachineId { get; set; }
    }

    private async Task PersistUnassignAsync(Domain.Entities.AppTask task, CancellationToken ct)
    {
        try
        {
            using var doc = JsonDocument.Parse(task.Payload!);
            var root = doc.RootElement;
            if (!root.TryGetProperty("layoutId", out var layoutIdEl) ||
                !root.TryGetProperty("slotId",   out var slotIdEl))
                return;

            if (!Guid.TryParse(layoutIdEl.GetString(), out var layoutId)) return;
            var slotId = slotIdEl.GetString();

            var layout = await canvasRepo.GetByIdAsync(layoutId, ct);
            if (layout is null) return;

            var layoutData = JsonSerializer.Deserialize<CanvasData>(layout.LayoutJson, _camelCase);
            if (layoutData?.Rooms is null) return;

            foreach (var room in layoutData.Rooms)
            {
                var slot = room.Slots?.FirstOrDefault(s => s.Id == slotId);
                if (slot is null) continue;
                slot.MachineId = null;
                break;
            }

            var newJson = JsonSerializer.Serialize(layoutData, _camelCase);
            layout.UpdateLayout(newJson, layout.UpdatedAt);
            await canvasRepo.SaveChangesAsync(ct);
        }
        catch { }
    }

    private async Task RevertUnassignAsync(Domain.Entities.AppTask task, CancellationToken ct)
    {
        try
        {
            using var doc = JsonDocument.Parse(task.Payload!);
            var root = doc.RootElement;
            if (!root.TryGetProperty("layoutId", out var layoutIdEl) ||
                !root.TryGetProperty("slotId",   out var slotIdEl))
                return;

            if (!Guid.TryParse(layoutIdEl.GetString(), out var layoutId)) return;
            var slotId = slotIdEl.GetString();

            var layout = await canvasRepo.GetByIdAsync(layoutId, ct);
            if (layout is null) return;

            var layoutData = JsonSerializer.Deserialize<CanvasData>(layout.LayoutJson, _camelCase);
            if (layoutData?.Rooms is null) return;

            foreach (var room in layoutData.Rooms)
            {
                var slot = room.Slots?.FirstOrDefault(s => s.Id == slotId);
                if (slot is null) continue;
                slot.MachineId = task.MachineId.ToString();
                break;
            }

            var newJson = JsonSerializer.Serialize(layoutData, _camelCase);
            layout.UpdateLayout(newJson, layout.UpdatedAt);
            await canvasRepo.SaveChangesAsync(ct);
        }
        catch { }
    }
}

using EnterpriseIT.Application.Features.Canvas;
using EnterpriseIT.Application.Features.Inventory.Move;
using EnterpriseIT.Application.DTOs.Tasks;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.UpdateStatus;

public class UpdateTaskStatusCommandHandler(
    ITaskRepository taskRepo,
    ICanvasRepository canvasRepo,
    IAuditService audit,
    ITaskNotifier notifier,
    IInventoryRepository items) : IRequestHandler<UpdateTaskStatusCommand, Result<TaskDto>>
{
    public async Task<Result<TaskDto>> Handle(UpdateTaskStatusCommand request, CancellationToken ct)
    {
        var task = await taskRepo.GetByIdAsync(request.TaskId, ct);
        if (task is null)
            return Result.Fail<TaskDto>("Task not found.");

        if (task.IsFinished)
            return Result.Fail<TaskDto>("This task is already finished.");

        (string? Problem, string? Audit, Guid ItemId) moved = default;
        if (ItemMove.Is(task.Action) && string.Equals(request.Status, "completed", StringComparison.OrdinalIgnoreCase))
        {
            // Saved below, together with the task
            moved = await ItemMove.ApplyAsync(task, items, ct);
            if (moved.Problem != null) return Result.Fail<TaskDto>(moved.Problem);
        }

        if (task.Action is "assign" or "unassign" && string.Equals(request.Status, "completed", StringComparison.OrdinalIgnoreCase))
        {
            var error = await canvasRepo.CommitPlacementAsync(task.MachineId, async () =>
            {
                var problem = Placement.Check(task, await canvasRepo.GetAllAsync(ct), apply: true);
                if (problem != null) return problem;
                task.Complete(request.Output);
                return null;
            }, ct);
            if (error != null)
                return Result.Fail<TaskDto>("Placement conflict: " + error + " Review the plan, then cancel and recreate the task if necessary.");
        }
        else
        {
            // Pending moves never change stored occupants. Cancelling must not replay stale placement data.
            switch (request.Status?.ToLowerInvariant())
            {
                case "completed": task.Complete(request.Output); break;
                case "failed": task.Fail(request.Output); break;
                case "cancelled": task.Cancel(request.Output); break;
                default: return Result.Fail<TaskDto>("Status must be 'completed', 'failed' or 'cancelled'.");
            }
            await taskRepo.SaveChangesAsync(ct);
        }
        if (moved.Audit != null)
            await audit.LogAsync("Inventory.Assigned", "Inventory", moved.ItemId, request.UpdatedById, moved.Audit, ct);
        await audit.LogAsync("TaskStatusUpdated", "AppTask", task.Id, request.UpdatedById,
            $"status={task.Status}", ct);

        await notifier.NotifyTaskStatusUpdatedAsync(
            task.Id, task.MachineId, task.Action, task.Status.ToString(), task.Output, ct);

        return Result.Ok(new TaskDto(task.Id, task.MachineId, null, task.Action, task.Payload,
            task.Status.ToString(), task.Output, task.CreatedAt, task.UpdatedAt));
    }
}

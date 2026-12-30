using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Canvas.Delete;

public class DeleteCanvasLayoutCommandHandler(ICanvasRepository canvasRepo, ITaskRepository taskRepo, IAuditService audit)
    : IRequestHandler<DeleteCanvasLayoutCommand, Result>
{
    public async Task<Result> Handle(DeleteCanvasLayoutCommand request, CancellationToken ct)
    {
        var layout = await canvasRepo.GetByIdAsync(request.Id, ct);
        if (layout is null)
            return Result.Fail("Layout not found.");

        if (!Placement.SameAssignments(layout.LayoutJson, "{\"rooms\":[]}"))
            return Result.Fail("Check the plan and unassign all PCs before deleting it.");

        // Block if there are pending or running assign tasks for this layout
        var hasPendingTasks = await taskRepo.HasPendingAssignTasksForLayoutAsync(request.Id, ct);
        if (hasPendingTasks)
            return Result.Fail("Cannot delete a layout with pending assignment tasks. Complete or cancel them first.");

        await canvasRepo.DeleteAsync(layout, ct);
        await canvasRepo.SaveChangesAsync(ct);
        await audit.LogAsync("Canvas.Deleted", "CanvasLayout", layout.Id, details: $"{layout.Department} floor {layout.Floor}", ct: ct);
        return Result.Ok();
    }
}

using System.Text.Json;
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

        // Block if any slot has a physically placed machine (not null, not pending)
        try
        {
            using var doc = JsonDocument.Parse(layout.LayoutJson);
            if (doc.RootElement.TryGetProperty("rooms", out var rooms))
            {
                foreach (var room in rooms.EnumerateArray())
                {
                    if (!room.TryGetProperty("slots", out var slots)) continue;
                    foreach (var slot in slots.EnumerateArray())
                    {
                        if (!slot.TryGetProperty("machineId", out var mid)) continue;
                        var val = mid.GetString();
                        if (!string.IsNullOrEmpty(val) && !val.StartsWith("pending:"))
                            return Result.Fail("Cannot delete a layout that has machines placed inside it.");
                    }
                }
            }
        }
        catch { /* malformed JSON — allow deletion */ }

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

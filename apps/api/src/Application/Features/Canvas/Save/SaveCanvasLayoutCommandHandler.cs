using EnterpriseIT.Application.DTOs.Canvas;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Canvas.Save;

public class SaveCanvasLayoutCommandHandler(ICanvasRepository repo, IAuditService audit)
    : IRequestHandler<SaveCanvasLayoutCommand, Result<CanvasLayoutDto>>
{
    public async Task<Result<CanvasLayoutDto>> Handle(SaveCanvasLayoutCommand request, CancellationToken ct)
    {
        var layout = await repo.GetByIdAsync(request.Id, ct);
        if (layout is null)
            return Result.Fail<CanvasLayoutDto>("Canvas layout not found.");

        try
        {
            if (layout.UpdatedAt == request.ClientUpdatedAt &&
                !Placement.SameAssignments(layout.LayoutJson, request.LayoutJson))
                return Result.Fail<CanvasLayoutDto>("Invalid plan or changed occupants. Use assignment tasks to move or unassign PCs before removing desks.");
            layout.UpdateLayout(request.LayoutJson, request.ClientUpdatedAt);
        }
        catch (InvalidOperationException ex)
        {
            return Result.Fail<CanvasLayoutDto>(ex.Message);
        }

        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Canvas.Updated", "CanvasLayout", layout.Id, details: $"{layout.Department} floor {layout.Floor}", ct: ct);
        return Result.Ok(new CanvasLayoutDto(layout.Id, layout.Department, layout.Floor, layout.LayoutJson, layout.UpdatedAt));
    }
}

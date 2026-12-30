using EnterpriseIT.Application.DTOs.Canvas;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Canvas.Create;

public class CreateCanvasLayoutCommandHandler(ICanvasRepository repo, IAuditService audit)
    : IRequestHandler<CreateCanvasLayoutCommand, Result<CanvasLayoutDto>>
{
    public async Task<Result<CanvasLayoutDto>> Handle(CreateCanvasLayoutCommand request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Department))
            return Result.Fail<CanvasLayoutDto>("Department is required.");

        var existing = await repo.GetByDepartmentFloorAsync(request.Department.Trim(), request.Floor, ct);
        if (existing is not null)
            return Result.Fail<CanvasLayoutDto>("A layout for this department and floor already exists.");

        var layout = CanvasLayout.Create(request.Department.Trim(), request.Floor);
        await repo.AddAsync(layout, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Canvas.Created", "CanvasLayout", layout.Id, details: $"{layout.Department} floor {layout.Floor}", ct: ct);

        return Result.Ok(new CanvasLayoutDto(layout.Id, layout.Department, layout.Floor, layout.LayoutJson, layout.UpdatedAt));
    }
}

using EnterpriseIT.Application.DTOs.Canvas;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Canvas.GetAll;

public class GetCanvasLayoutsQueryHandler(ICanvasRepository repo)
    : IRequestHandler<GetCanvasLayoutsQuery, Result<IReadOnlyList<CanvasLayoutDto>>>
{
    public async Task<Result<IReadOnlyList<CanvasLayoutDto>>> Handle(
        GetCanvasLayoutsQuery request, CancellationToken ct)
    {
        var layouts = await repo.GetAllAsync(ct);
        var dtos = layouts.Select(l => new CanvasLayoutDto(l.Id, l.Department, l.Floor, l.LayoutJson, l.UpdatedAt)).ToList();
        return Result.Ok<IReadOnlyList<CanvasLayoutDto>>(dtos);
    }
}

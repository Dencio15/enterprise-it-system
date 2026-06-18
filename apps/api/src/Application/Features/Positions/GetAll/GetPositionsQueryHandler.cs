using EnterpriseIT.Application.DTOs.Positions;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Positions.GetAll;

public class GetPositionsQueryHandler(IPositionRepository repo)
    : IRequestHandler<GetPositionsQuery, Result<IReadOnlyList<PositionDto>>>
{
    public async Task<Result<IReadOnlyList<PositionDto>>> Handle(GetPositionsQuery _, CancellationToken ct)
    {
        var positions = await repo.GetAllAsync(ct);
        return Result.Ok<IReadOnlyList<PositionDto>>(
            positions.Select(p => new PositionDto(p.Id, p.Name)).ToList());
    }
}

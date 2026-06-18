using EnterpriseIT.Application.DTOs.Positions;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Positions.GetAll;

public record GetPositionsQuery : IRequest<Result<IReadOnlyList<PositionDto>>>;

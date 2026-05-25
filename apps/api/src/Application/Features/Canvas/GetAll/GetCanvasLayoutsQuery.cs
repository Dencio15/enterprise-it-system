using EnterpriseIT.Application.DTOs.Canvas;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Canvas.GetAll;

public record GetCanvasLayoutsQuery : IRequest<Result<IReadOnlyList<CanvasLayoutDto>>>;

using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Canvas.Delete;

public record DeleteCanvasLayoutCommand(Guid Id) : IRequest<Result>;

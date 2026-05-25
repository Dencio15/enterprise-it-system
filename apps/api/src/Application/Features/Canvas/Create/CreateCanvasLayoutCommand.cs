using EnterpriseIT.Application.DTOs.Canvas;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Canvas.Create;

public record CreateCanvasLayoutCommand(string Department, int Floor) : IRequest<Result<CanvasLayoutDto>>;

using EnterpriseIT.Application.DTOs.Canvas;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Canvas.Save;

public record SaveCanvasLayoutCommand(Guid Id, string LayoutJson, DateTimeOffset ClientUpdatedAt)
    : IRequest<Result<CanvasLayoutDto>>;

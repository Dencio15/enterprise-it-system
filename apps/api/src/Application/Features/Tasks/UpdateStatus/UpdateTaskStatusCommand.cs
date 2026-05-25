using EnterpriseIT.Application.DTOs.Tasks;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.UpdateStatus;

public record UpdateTaskStatusCommand(Guid TaskId, string Status, string? Output, Guid? UpdatedById)
    : IRequest<Result<TaskDto>>;

using EnterpriseIT.Application.DTOs.Tasks;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Tasks.Dispatch;

public record DispatchTaskCommand(
    Guid MachineId,
    string Action,
    string? Payload,
    Guid? RequestedById) : IRequest<Result<TaskDto>>;

using EnterpriseIT.Application.DTOs.Machines;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.Update;

public record UpdateMachineCommand(Guid Id, string? Notes, List<string>? Tags)
    : IRequest<Result<MachineListItem>>;

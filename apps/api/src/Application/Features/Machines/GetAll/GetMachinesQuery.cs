using EnterpriseIT.Application.DTOs.Machines;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.GetAll;

public record GetMachinesQuery : IRequest<Result<IReadOnlyList<MachineListItem>>>;

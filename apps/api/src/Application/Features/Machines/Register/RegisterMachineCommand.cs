using EnterpriseIT.Application.DTOs.Machines;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.Register;

public record RegisterMachineCommand(
    string Mac,
    string Hostname,
    string? Os,
    string? Cpu,
    int? RamMb,
    string? Ip
) : IRequest<Result<RegisterMachineResponse>>;

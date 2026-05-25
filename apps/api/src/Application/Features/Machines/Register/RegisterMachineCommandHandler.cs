using System.Security.Cryptography;
using EnterpriseIT.Application.DTOs.Machines;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.Register;

public class RegisterMachineCommandHandler(
    IMachineRepository machineRepository,
    IAuditService auditService) : IRequestHandler<RegisterMachineCommand, Result<RegisterMachineResponse>>
{
    public async Task<Result<RegisterMachineResponse>> Handle(
        RegisterMachineCommand request, CancellationToken ct)
    {
        var existing = await machineRepository.GetByMacAddressAsync(request.Mac, ct);

        if (existing is not null)
        {
            existing.MarkOnline(request.Ip);
            await machineRepository.SaveChangesAsync(ct);

            await auditService.LogAsync(
                action: "Machine.Reconnected",
                entityType: "Machine",
                entityId: existing.Id,
                details: $"{{\"mac\":\"{request.Mac}\",\"hostname\":\"{request.Hostname}\"}}",
                ct: ct);

            return Result.Ok(new RegisterMachineResponse(existing.Id, existing.MachineToken, IsNew: false));
        }

        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
        var machine = Machine.Register(
            request.Hostname, request.Mac, request.Ip,
            request.Os, request.Cpu, request.RamMb, token);

        await machineRepository.AddAsync(machine, ct);
        await machineRepository.SaveChangesAsync(ct);

        await auditService.LogAsync(
            action: "Machine.Registered",
            entityType: "Machine",
            entityId: machine.Id,
            details: $"{{\"mac\":\"{request.Mac}\",\"hostname\":\"{request.Hostname}\"}}",
            ct: ct);

        return Result.Ok(new RegisterMachineResponse(machine.Id, machine.MachineToken, IsNew: true));
    }
}

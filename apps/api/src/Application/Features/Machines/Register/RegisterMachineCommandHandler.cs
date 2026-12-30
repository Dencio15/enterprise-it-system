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

        var token = Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));

        if (existing is not null)
        {
            // Anyone can send a MAC address, so it must not be enough to get an existing PC's key
            if (!existing.CanRegisterAgain)
                return Result.Fail("This PC is already registered. An admin has to reset its key first.");

            existing.RegisterAgain(request.Hostname, request.Ip, request.Os, request.Cpu, request.Ram, token);
            await machineRepository.SaveChangesAsync(ct);

            await auditService.LogAsync(
                action: "Machine.RegisteredAgain",
                entityType: "Machine",
                entityId: existing.Id,
                details: $"mac={request.Mac} hostname={request.Hostname}",
                ct: ct);

            return Result.Ok(new RegisterMachineResponse(existing.Id, token, IsNew: false));
        }

        var machine = Machine.Register(
            request.Hostname, request.Mac, request.Ip,
            request.Os, request.Cpu, request.Ram, token);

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

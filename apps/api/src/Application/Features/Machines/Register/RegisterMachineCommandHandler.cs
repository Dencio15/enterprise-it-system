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
        var mac = Machine.NormalizeMac(request.Mac);
        if (mac == null || !Machine.ValidInventory(request.Hostname, request.Os, request.Cpu, request.Ram, request.Ip))
            return Result.Fail("Invalid MAC address or machine inventory.");

        var existing = await machineRepository.GetByMacAddressAsync(mac, ct);
        // The agent persists a random secret BEFORE the POST. A lost response can be retried with that
        // same secret. A MAC alone still never retrieves an existing key. Legacy clients get a random key.
        var key = request.EnrollmentKey;
        if (key != null && (key.Length != 64 || !key.All(char.IsAsciiHexDigit)))
            return Result.Fail("Invalid enrollment key.");
        var token = key == null ? Convert.ToBase64String(RandomNumberGenerator.GetBytes(48)) : $"v2:{mac}:{key}";
        if (existing is not null)
        {
            if (key != null && CryptographicOperations.FixedTimeEquals(
                System.Text.Encoding.UTF8.GetBytes(token), System.Text.Encoding.UTF8.GetBytes(existing.MachineToken)))
                return Result.Ok(new RegisterMachineResponse(existing.Id, token, IsNew: false));

            // Anyone can send a MAC address, so it must not be enough to get an existing PC's key
            if (!existing.CanRegisterAgain)
                return Result.Fail("This PC is already registered. An admin has to reset its key first.");

            existing.RegisterAgain(request.Hostname.Trim(), request.Ip, request.Os, request.Cpu, request.Ram, token);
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
            request.Hostname.Trim(), mac, request.Ip,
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

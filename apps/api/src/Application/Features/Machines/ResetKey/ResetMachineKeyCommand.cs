using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.ResetKey;

public record ResetMachineKeyCommand(Guid MachineId) : IRequest<Result>;

public class ResetMachineKeyCommandHandler(IMachineRepository repo, IAuditService audit)
    : IRequestHandler<ResetMachineKeyCommand, Result>
{
    public async Task<Result> Handle(ResetMachineKeyCommand request, CancellationToken ct)
    {
        var machine = await repo.GetByIdAsync(request.MachineId, ct);
        if (machine is null) return Result.Fail("PC not found.");

        machine.ResetKey();
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Machine.KeyReset", "Machine", machine.Id, details: $"hostname={machine.Hostname}", ct: ct);
        return Result.Ok();
    }
}

using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.Delete;

public record DeleteMachineCommand(Guid MachineId) : IRequest<Result>;

public class DeleteMachineCommandHandler(
    IMachineRepository repo,
    ICanvasRepository canvasRepo,
    IAgentNotifier agents,
    IAuditService audit) : IRequestHandler<DeleteMachineCommand, Result>
{
    public async Task<Result> Handle(DeleteMachineCommand request, CancellationToken ct)
    {
        var machine = await repo.GetByIdAsync(request.MachineId, ct);
        if (machine is null) return Result.Fail("PC not found.");
        if (agents.IsConnected(machine.Id))
            return Result.Fail("This PC is online. Stop its agent first.");

        var plan = (await canvasRepo.GetAllAsync(ct)).FirstOrDefault(l => l.LayoutJson.Contains(machine.Id.ToString()));
        if (plan is not null)
            return Result.Fail($"This PC is still on the floor plan \"{plan.Department}\". Move it to Unassigned first.");

        await repo.DeleteWithHistoryAsync(machine, ct);
        await audit.LogAsync("Machine.Deleted", "Machine", machine.Id, details: $"hostname={machine.Hostname} mac={machine.MacAddress}", ct: ct);
        return Result.Ok();
    }
}

using EnterpriseIT.Application.DTOs.Machines;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.Update;

public class UpdateMachineCommandHandler(IMachineRepository repo)
    : IRequestHandler<UpdateMachineCommand, Result<MachineListItem>>
{
    public async Task<Result<MachineListItem>> Handle(UpdateMachineCommand request, CancellationToken ct)
    {
        var machine = await repo.GetByIdAsync(request.Id, ct);
        if (machine is null)
            return Result.Fail<MachineListItem>("Machine not found.");

        machine.UpdateNotesAndTags(request.Notes, request.Tags);
        await repo.SaveChangesAsync(ct);

        return Result.Ok(new MachineListItem(
            machine.Id, machine.Hostname, machine.MacAddress,
            machine.IpAddress, machine.Os, machine.Cpu, machine.RamMb,
            machine.Status.ToString(),
            machine.AssignedEmployeeId?.ToString(),
            machine.AssignedEmployee?.Name,
            machine.Notes, machine.Tags,
            machine.RegisteredAt, machine.LastSeenAt));
    }
}

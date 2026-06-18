using EnterpriseIT.Application.DTOs.Machines;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.GetAll;

public class GetMachinesQueryHandler(IMachineRepository repo)
    : IRequestHandler<GetMachinesQuery, Result<IReadOnlyList<MachineListItem>>>
{
    public async Task<Result<IReadOnlyList<MachineListItem>>> Handle(
        GetMachinesQuery request, CancellationToken ct)
    {
        var machines = await repo.GetAllAsync(ct);

        var items = machines
            .Select(m => new MachineListItem(
                m.Id,
                m.Hostname,
                m.MacAddress,
                m.IpAddress,
                m.Os,
                m.Cpu,
                m.RamMb,
                m.Status.ToString(),
                m.AssignedEmployeeId?.ToString(),
                m.AssignedEmployee?.Name,
                m.Notes,
                m.Tags,
                m.RegisteredAt,
                m.LastSeenAt))
            .ToList();

        return Result.Ok<IReadOnlyList<MachineListItem>>(items);
    }
}

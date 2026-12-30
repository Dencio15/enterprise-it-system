using EnterpriseIT.Application.DTOs.Machines;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.GetAlerts;

public record GetMachineAlertsQuery : IRequest<Result<IReadOnlyList<MachineAlertDto>>>;

/// <summary>Alerts are worked out on each request, so they clear by themselves once the PC is fine again.</summary>
public class GetMachineAlertsQueryHandler(IMachineAlertRepository repo)
    : IRequestHandler<GetMachineAlertsQuery, Result<IReadOnlyList<MachineAlertDto>>>
{
    private static readonly TimeSpan OfflineFor = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan CpuFor = TimeSpan.FromMinutes(10);
    private const int CpuPct = 90;
    private const int DiskFreePct = 10;

    public async Task<Result<IReadOnlyList<MachineAlertDto>>> Handle(GetMachineAlertsQuery request, CancellationToken ct)
    {
        // Worst first: gone, then about to stop working, then slow
        var alerts = new List<MachineAlertDto>();
        alerts.AddRange(await repo.GetOfflineAsync(OfflineFor, ct));
        alerts.AddRange(await repo.GetDiskBelowAsync(DiskFreePct, ct));
        alerts.AddRange(await repo.GetCpuAtLeastAsync(CpuPct, CpuFor, ct));
        return Result.Ok<IReadOnlyList<MachineAlertDto>>(alerts);
    }
}

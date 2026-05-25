using EnterpriseIT.Application.DTOs.Machines;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.GetMetrics;

public class GetMachineMetricsQueryHandler(IMetricsRepository repo)
    : IRequestHandler<GetMachineMetricsQuery, Result<IReadOnlyList<MetricPointDto>>>
{
    public async Task<Result<IReadOnlyList<MetricPointDto>>> Handle(
        GetMachineMetricsQuery request, CancellationToken ct)
    {
        var rows = await repo.GetRecentAsync(request.MachineId, request.Limit, ct);
        var dtos = rows
            .OrderBy(m => m.RecordedAt)
            .Select(m => new MetricPointDto(
                m.RecordedAt, m.CpuPct, m.RamPct, m.DiskGb, m.NetUpKbps, m.NetDnKbps))
            .ToList();
        return Result.Ok<IReadOnlyList<MetricPointDto>>(dtos);
    }
}

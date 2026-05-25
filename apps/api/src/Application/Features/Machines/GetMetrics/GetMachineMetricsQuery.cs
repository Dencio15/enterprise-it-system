using EnterpriseIT.Application.DTOs.Machines;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.GetMetrics;

public record GetMachineMetricsQuery(Guid MachineId, int Limit = 60)
    : IRequest<Result<IReadOnlyList<MetricPointDto>>>;

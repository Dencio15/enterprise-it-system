namespace EnterpriseIT.Application.DTOs.Machines;

public record MetricPointDto(
    DateTimeOffset RecordedAt,
    short? CpuPct,
    short? RamPct,
    short? DiskGb,
    int?   NetUpKbps,
    int?   NetDnKbps);

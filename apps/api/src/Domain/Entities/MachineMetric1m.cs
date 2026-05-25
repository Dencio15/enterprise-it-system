namespace EnterpriseIT.Domain.Entities;

public class MachineMetric1m
{
    public long Id { get; private set; }
    public Guid MachineId { get; private set; }
    public DateTimeOffset BucketAt { get; private set; }
    public short? AvgCpuPct { get; private set; }
    public short? AvgRamPct { get; private set; }
    public short? AvgDiskGb { get; private set; }
    public int? AvgNetUpKbps { get; private set; }
    public int? AvgNetDnKbps { get; private set; }
    public int SampleCount { get; private set; }

    public Machine Machine { get; private set; } = default!;

    private MachineMetric1m() { }
}

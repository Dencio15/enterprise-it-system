namespace EnterpriseIT.Domain.Entities;

public class MachineMetric
{
    public long Id { get; private set; }
    public Guid MachineId { get; private set; }
    public short? CpuPct { get; private set; }
    public short? RamPct { get; private set; }
    public short? DiskGb { get; private set; }
    /// <summary>Free space of the fullest drive. Null from agents that do not send it: unknown, not full.</summary>
    public short? DiskFreePct { get; private set; }
    public int? NetUpKbps { get; private set; }
    public int? NetDnKbps { get; private set; }
    public DateTimeOffset RecordedAt { get; private set; }

    public Machine Machine { get; private set; } = default!;

    private MachineMetric() { }

    public static MachineMetric Record(Guid machineId, short? cpu, short? ram,
        short? disk, short? diskFree, int? netUp, int? netDn)
    {
        return new MachineMetric
        {
            MachineId = machineId,
            CpuPct = cpu,
            RamPct = ram,
            DiskGb = disk,
            DiskFreePct = diskFree,
            NetUpKbps = netUp,
            NetDnKbps = netDn,
            RecordedAt = DateTimeOffset.UtcNow
        };
    }
}

using EnterpriseIT.Application.DTOs.Machines;

namespace EnterpriseIT.Application.Interfaces;

public interface IMachineAlertRepository
{
    /// <summary>Most recently lost first. PCs that never connected are not included.</summary>
    Task<IReadOnlyList<MachineAlertDto>> GetOfflineAsync(TimeSpan longerThan, CancellationToken ct = default);
    /// <summary>Online PCs whose fullest drive has less than this free, fullest first.</summary>
    Task<IReadOnlyList<MachineAlertDto>> GetDiskBelowAsync(int freePct, CancellationToken ct = default);
    /// <summary>Online PCs that never went below this for the whole period, busiest first.</summary>
    Task<IReadOnlyList<MachineAlertDto>> GetCpuAtLeastAsync(int pct, TimeSpan during, CancellationToken ct = default);
}

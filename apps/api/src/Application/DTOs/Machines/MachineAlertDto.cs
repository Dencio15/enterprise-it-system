namespace EnterpriseIT.Application.DTOs.Machines;

/// <param name="Kind">offline, disk or cpu</param>
/// <param name="Value">Free percent for disk, average percent for cpu, null for offline</param>
/// <param name="Since">When an offline PC was last seen, otherwise null</param>
public record MachineAlertDto(Guid MachineId, string Hostname, string Kind, int? Value, DateTimeOffset? Since);

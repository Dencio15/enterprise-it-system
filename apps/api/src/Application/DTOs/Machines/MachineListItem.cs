namespace EnterpriseIT.Application.DTOs.Machines;

public record MachineListItem(
    Guid Id,
    string Hostname,
    string MacAddress,
    string? IpAddress,
    string? Os,
    string? Cpu,
    int? RamMb,
    string Status,
    string ContainerType,
    string? AssignedEmployeeId,
    string? AssignedEmployeeName,
    DateTimeOffset RegisteredAt,
    DateTimeOffset? LastSeenAt);

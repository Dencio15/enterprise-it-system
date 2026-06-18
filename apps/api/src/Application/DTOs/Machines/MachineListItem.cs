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
    string? AssignedEmployeeId,
    string? AssignedEmployeeName,
    string? Notes,
    List<string> Tags,
    DateTimeOffset RegisteredAt,
    DateTimeOffset? LastSeenAt);

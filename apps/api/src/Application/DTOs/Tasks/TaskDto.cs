namespace EnterpriseIT.Application.DTOs.Tasks;

public record TaskDto(
    Guid Id,
    Guid MachineId,
    string? MachineHostname,
    string Action,
    string? Payload,
    string Status,
    string? Output,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string? CreatedByName = null);

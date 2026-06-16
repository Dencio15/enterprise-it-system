namespace EnterpriseIT.Application.DTOs.Forms;

public record FormDto(
    Guid Id,
    string Type,
    string Title,
    string Status,
    string Payload,
    Guid? EmployeeId,
    string? EmployeeName,
    Guid CreatedBy,
    string? ApprovalNote,
    string? ApprovedByName,
    DateTimeOffset? RequestedAt,
    DateTimeOffset? DecidedAt,
    DateTimeOffset? CompletedAt,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

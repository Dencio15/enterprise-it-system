namespace EnterpriseIT.Application.DTOs.Users;

public record UserDto(
    Guid Id,
    string Username,
    string Email,
    bool IsActive,
    Guid? EmployeeId,
    string? EmployeeName,
    DateTimeOffset CreatedAt);

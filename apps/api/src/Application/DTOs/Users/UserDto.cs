namespace EnterpriseIT.Application.DTOs.Users;

public record UserDto(
    Guid Id,
    string Username,
    string Email,
    bool IsActive,
    string Role,
    Guid? EmployeeId,
    string? EmployeeName,
    DateTimeOffset CreatedAt);

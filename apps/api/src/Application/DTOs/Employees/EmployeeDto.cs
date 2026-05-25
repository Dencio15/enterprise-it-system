namespace EnterpriseIT.Application.DTOs.Employees;

public record EmployeeDto(
    Guid Id,
    string Name,
    string? Department,
    string? Email,
    DateTimeOffset CreatedAt);

namespace EnterpriseIT.Application.DTOs.Employees;

public record EmployeeDto(
    Guid Id,
    string FirstName,
    string LastName,
    string Name,
    string Email,
    string Role,
    string Status,
    string? Position,
    string? Department,
    string? SalaryType,
    decimal? SalaryRate,
    decimal? CommissionRate,
    decimal Balance,
    decimal OutstandingDebt,
    DateOnly? HireDate,
    DateOnly? TerminationDate,
    string? Notes,
    bool IsActive,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

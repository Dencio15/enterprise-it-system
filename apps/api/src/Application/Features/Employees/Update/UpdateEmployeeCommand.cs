using EnterpriseIT.Application.DTOs.Employees;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Update;

public record UpdateEmployeeCommand(
    Guid Id,
    string FirstName,
    string LastName,
    string Email,
    string? Role,
    string? Status,
    string? Position,
    string? Department,
    string? SalaryType,
    decimal? SalaryRate,
    decimal? CommissionRate,
    DateOnly? HireDate,
    DateOnly? TerminationDate,
    string? Notes,
    bool IsActive)
    : IRequest<Result<EmployeeDto>>;

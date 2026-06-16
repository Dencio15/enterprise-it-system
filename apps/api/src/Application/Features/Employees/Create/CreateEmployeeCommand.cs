using EnterpriseIT.Application.DTOs.Employees;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Create;

public record CreateEmployeeCommand(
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
    string? Notes)
    : IRequest<Result<EmployeeDto>>;

using EnterpriseIT.Application.DTOs.Employees;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Create;

public record CreateEmployeeCommand(string Name, string? Department, string? Email)
    : IRequest<Result<EmployeeDto>>;

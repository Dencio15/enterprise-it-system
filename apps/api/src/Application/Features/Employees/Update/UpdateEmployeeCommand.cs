using EnterpriseIT.Application.DTOs.Employees;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Update;

public record UpdateEmployeeCommand(Guid Id, string Name, string? Department, string? Email)
    : IRequest<Result<EmployeeDto>>;

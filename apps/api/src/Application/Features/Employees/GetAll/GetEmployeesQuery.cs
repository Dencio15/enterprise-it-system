using EnterpriseIT.Application.DTOs.Employees;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.GetAll;

public record GetEmployeesQuery : IRequest<Result<IReadOnlyList<EmployeeDto>>>;

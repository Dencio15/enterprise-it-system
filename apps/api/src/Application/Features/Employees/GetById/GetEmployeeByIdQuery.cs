using EnterpriseIT.Application.DTOs.Employees;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.GetById;

public record GetEmployeeByIdQuery(Guid Id) : IRequest<Result<EmployeeDto>>;

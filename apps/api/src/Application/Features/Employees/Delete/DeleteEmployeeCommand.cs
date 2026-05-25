using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Delete;

public record DeleteEmployeeCommand(Guid Id) : IRequest<Result>;

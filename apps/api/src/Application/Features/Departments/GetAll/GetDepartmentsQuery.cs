using EnterpriseIT.Application.DTOs.Departments;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Departments.GetAll;

public record GetDepartmentsQuery : IRequest<Result<IReadOnlyList<DepartmentDto>>>;

using EnterpriseIT.Application.DTOs.Forms;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.GetForms;

public record GetEmployeeFormsQuery(Guid EmployeeId) : IRequest<Result<IReadOnlyList<FormDto>>>;

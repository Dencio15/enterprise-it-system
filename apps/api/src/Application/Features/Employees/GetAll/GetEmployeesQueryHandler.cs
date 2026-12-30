using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Application.Features.Employees;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.GetAll;

public class GetEmployeesQueryHandler(IEmployeeRepository repo, ICurrentUser caller)
    : IRequestHandler<GetEmployeesQuery, Result<IReadOnlyList<EmployeeDto>>>
{
    public async Task<Result<IReadOnlyList<EmployeeDto>>> Handle(
        GetEmployeesQuery request, CancellationToken ct)
    {
        var employees = await repo.GetAllAsync(ct);
        var dtos = employees.Select(e => e.ToDto().VisibleTo(caller)).ToList();
        return Result.Ok<IReadOnlyList<EmployeeDto>>(dtos);
    }
}

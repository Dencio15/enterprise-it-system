using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.GetAll;

public class GetEmployeesQueryHandler(IEmployeeRepository repo)
    : IRequestHandler<GetEmployeesQuery, Result<IReadOnlyList<EmployeeDto>>>
{
    public async Task<Result<IReadOnlyList<EmployeeDto>>> Handle(
        GetEmployeesQuery request, CancellationToken ct)
    {
        var employees = await repo.GetAllAsync(ct);
        var dtos = employees
            .Select(e => new EmployeeDto(e.Id, e.Name, e.Department, e.Email, e.CreatedAt))
            .ToList();
        return Result.Ok<IReadOnlyList<EmployeeDto>>(dtos);
    }
}

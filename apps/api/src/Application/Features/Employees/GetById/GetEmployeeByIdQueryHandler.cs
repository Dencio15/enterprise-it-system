using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.GetById;

public class GetEmployeeByIdQueryHandler(IEmployeeRepository repo)
    : IRequestHandler<GetEmployeeByIdQuery, Result<EmployeeDto>>
{
    public async Task<Result<EmployeeDto>> Handle(GetEmployeeByIdQuery request, CancellationToken ct)
    {
        var employee = await repo.GetByIdAsync(request.Id, ct);
        if (employee is null)
            return Result.Fail<EmployeeDto>("Employee not found.");
        return Result.Ok(employee.ToDto());
    }
}

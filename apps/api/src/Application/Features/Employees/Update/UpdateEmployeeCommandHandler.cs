using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Update;

public class UpdateEmployeeCommandHandler(IEmployeeRepository repo, IAuditService audit)
    : IRequestHandler<UpdateEmployeeCommand, Result<EmployeeDto>>
{
    public async Task<Result<EmployeeDto>> Handle(UpdateEmployeeCommand request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return Result.Fail<EmployeeDto>("Name is required.");

        var employee = await repo.GetByIdAsync(request.Id, ct);
        if (employee is null)
            return Result.Fail<EmployeeDto>("Employee not found.");

        employee.Update(request.Name.Trim(), request.Department?.Trim(), request.Email?.Trim());
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Employee", "Updated", employee.Id, null, $"name={employee.Name}", ct);

        return Result.Ok(new EmployeeDto(employee.Id, employee.Name, employee.Department, employee.Email, employee.CreatedAt));
    }
}

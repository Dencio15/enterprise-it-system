using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Update;

public class UpdateEmployeeCommandHandler(IEmployeeRepository repo, IAuditService audit)
    : IRequestHandler<UpdateEmployeeCommand, Result<EmployeeDto>>
{
    public async Task<Result<EmployeeDto>> Handle(UpdateEmployeeCommand r, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(r.FirstName))
            return Result.Fail<EmployeeDto>("First name is required.");
        if (string.IsNullOrWhiteSpace(r.LastName))
            return Result.Fail<EmployeeDto>("Last name is required.");
        if (string.IsNullOrWhiteSpace(r.Email))
            return Result.Fail<EmployeeDto>("Email is required.");

        var employee = await repo.GetByIdAsync(r.Id, ct);
        if (employee is null) return Result.Fail<EmployeeDto>("Employee not found.");

        employee.Update(
            r.FirstName, r.LastName, r.Email,
            r.Role, r.Status, r.Position, r.Department,
            r.SalaryType, r.SalaryRate, r.CommissionRate,
            r.HireDate, r.TerminationDate, r.Notes, r.IsActive);

        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Employee", "Updated", employee.Id, null, $"name={employee.Name}", ct);

        return Result.Ok(employee.ToDto());
    }
}

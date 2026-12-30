using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Update;

public class UpdateEmployeeCommandHandler(IEmployeeRepository repo, ICurrentUser caller, IAuditService audit)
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
        if (await repo.EmailExistsAsync(r.Email.Trim(), r.Id, ct))
            return Result.Fail<EmployeeDto>("Another employee already has this email.");

        var employee = await repo.GetByIdAsync(r.Id, ct);
        if (employee is null) return Result.Fail<EmployeeDto>("Employee not found.");

        employee.Update(
            r.FirstName, r.LastName, r.Email,
            r.Role, r.Status, r.Position, r.Department,
            caller.SeesPay ? r.SalaryType : employee.SalaryType,
            caller.SeesPay ? r.SalaryRate : employee.SalaryRate,
            caller.SeesPay ? r.CommissionRate : employee.CommissionRate,
            r.HireDate, r.TerminationDate, r.Notes, r.IsActive);

        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Employee.Updated", "Employee", employee.Id, null, $"name={employee.Name}", ct);

        return Result.Ok(employee.ToDto().VisibleTo(caller));
    }
}

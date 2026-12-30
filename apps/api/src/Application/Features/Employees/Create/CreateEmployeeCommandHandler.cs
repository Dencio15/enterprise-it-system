using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Create;

public class CreateEmployeeCommandHandler(IEmployeeRepository repo, ICurrentUser caller, IAuditService audit)
    : IRequestHandler<CreateEmployeeCommand, Result<EmployeeDto>>
{
    public async Task<Result<EmployeeDto>> Handle(CreateEmployeeCommand r, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(r.FirstName))
            return Result.Fail<EmployeeDto>("First name is required.");
        if (string.IsNullOrWhiteSpace(r.LastName))
            return Result.Fail<EmployeeDto>("Last name is required.");
        if (string.IsNullOrWhiteSpace(r.Email))
            return Result.Fail<EmployeeDto>("Email is required.");
        if (await repo.EmailExistsAsync(r.Email.Trim(), null, ct))
            return Result.Fail<EmployeeDto>("Another employee already has this email.");

        var employee = Employee.Create(
            r.FirstName, r.LastName, r.Email,
            r.Role, r.Status, r.Position, r.Department,
            caller.IsAdmin ? r.SalaryType : null, caller.IsAdmin ? r.SalaryRate : null, caller.IsAdmin ? r.CommissionRate : null,
            r.HireDate, r.TerminationDate, r.Notes);

        await repo.AddAsync(employee, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Employee.Created", "Employee", employee.Id, null, $"name={employee.Name}", ct);

        return Result.Ok(employee.ToDto().VisibleTo(caller));
    }
}

using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Create;

public class CreateEmployeeCommandHandler(IEmployeeRepository repo, IAuditService audit)
    : IRequestHandler<CreateEmployeeCommand, Result<EmployeeDto>>
{
    public async Task<Result<EmployeeDto>> Handle(CreateEmployeeCommand r, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(r.FirstName))
            return Result.Fail<EmployeeDto>("First name is required.");
        if (string.IsNullOrWhiteSpace(r.LastName))
            return Result.Fail<EmployeeDto>("Last name is required.");

        var employee = Employee.Create(
            r.FirstName, r.LastName, r.MiddleName, r.Suffix,
            r.Phone, r.DateOfBirth, r.Gender, r.MaritalStatus,
            r.Address, r.EmergencyContactName, r.EmergencyContactPhone,
            r.HireDate, r.EmploymentStatus, r.EmploymentType,
            r.DepartmentId, r.PositionId, r.ProfilePhoto);

        await repo.AddAsync(employee, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Employee", "Created", employee.Id, null, $"name={employee.Name}", ct);

        var loaded = await repo.GetByIdAsync(employee.Id, ct);
        return Result.Ok(loaded!.ToDto());
    }
}

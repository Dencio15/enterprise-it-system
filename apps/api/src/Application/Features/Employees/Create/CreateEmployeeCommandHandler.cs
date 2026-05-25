using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Create;

public class CreateEmployeeCommandHandler(IEmployeeRepository repo, IAuditService audit)
    : IRequestHandler<CreateEmployeeCommand, Result<EmployeeDto>>
{
    public async Task<Result<EmployeeDto>> Handle(CreateEmployeeCommand request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
            return Result.Fail<EmployeeDto>("Name is required.");

        var employee = Employee.Create(request.Name.Trim(), request.Department?.Trim(), request.Email?.Trim());
        await repo.AddAsync(employee, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Employee", "Created", employee.Id, null, $"name={employee.Name}", ct);

        return Result.Ok(new EmployeeDto(employee.Id, employee.Name, employee.Department, employee.Email, employee.CreatedAt));
    }
}

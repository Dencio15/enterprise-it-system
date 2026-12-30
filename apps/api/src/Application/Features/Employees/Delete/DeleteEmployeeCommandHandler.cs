using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Employees.Delete;

public class DeleteEmployeeCommandHandler(IEmployeeRepository repo, IAuditService audit)
    : IRequestHandler<DeleteEmployeeCommand, Result>
{
    public async Task<Result> Handle(DeleteEmployeeCommand request, CancellationToken ct)
    {
        var employee = await repo.GetByIdAsync(request.Id, ct);
        if (employee is null)
            return Result.Fail("Employee not found.");

        await repo.DeleteAsync(employee, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Employee.Deleted", "Employee", employee.Id, null, $"name={employee.Name}", ct);

        return Result.Ok();
    }
}

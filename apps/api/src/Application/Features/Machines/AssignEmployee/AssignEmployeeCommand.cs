using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Machines.AssignEmployee;

/// <summary>Sets who uses a PC, or nobody when EmployeeId is null.</summary>
public record AssignEmployeeCommand(Guid MachineId, Guid? EmployeeId) : IRequest<Result>;

public class AssignEmployeeCommandHandler(IMachineRepository repo, IEmployeeRepository employees, IAuditService audit)
    : IRequestHandler<AssignEmployeeCommand, Result>
{
    public async Task<Result> Handle(AssignEmployeeCommand request, CancellationToken ct)
    {
        var machine = await repo.GetByIdAsync(request.MachineId, ct);
        if (machine is null) return Result.Fail("PC not found.");

        string to = "nobody";
        if (request.EmployeeId is { } employeeId)
        {
            var employee = await employees.GetByIdAsync(employeeId, ct);
            if (employee is null) return Result.Fail("Employee not found.");
            machine.AssignEmployee(employeeId);
            to = employee.Name;
        }
        else machine.UnassignEmployee();

        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Machine.EmployeeAssigned", "Machine", machine.Id, details: $"hostname={machine.Hostname} to={to}", ct: ct);
        return Result.Ok();
    }
}

using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Features.Employees;

public static class EmployeeMappings
{
    public static EmployeeDto ToDto(this Employee e) => new(
        e.Id, e.FirstName, e.LastName, e.Name,
        e.Email, e.Role, e.Status,
        e.Position, e.Department,
        e.SalaryType, e.SalaryRate, e.CommissionRate,
        e.Balance, e.OutstandingDebt,
        e.HireDate, e.TerminationDate,
        e.Notes, e.IsActive,
        e.CreatedAt, e.UpdatedAt);

    /// <summary>Pay is for admins and HR only.</summary>
    public static EmployeeDto VisibleTo(this EmployeeDto dto, ICurrentUser caller) => caller.SeesPay
        ? dto
        : dto with { SalaryType = null, SalaryRate = null, CommissionRate = null, Balance = 0, OutstandingDebt = 0 };
}

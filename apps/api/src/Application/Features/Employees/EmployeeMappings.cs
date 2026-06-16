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
}

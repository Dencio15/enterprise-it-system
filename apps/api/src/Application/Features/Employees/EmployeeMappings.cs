using EnterpriseIT.Application.DTOs.Employees;
using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Features.Employees;

public static class EmployeeMappings
{
    public static EmployeeDto ToDto(this Employee e) => new(
        e.Id, e.FirstName, e.MiddleName, e.LastName, e.Suffix, e.Name,
        e.Phone, e.DateOfBirth, e.Gender, e.MaritalStatus, e.Address,
        e.EmergencyContactName, e.EmergencyContactPhone,
        e.HireDate, e.EmploymentStatus, e.EmploymentType,
        e.DepartmentId, e.Department?.Name,
        e.PositionId, e.Position?.Name,
        e.ProfilePhoto,
        e.CreatedAt, e.UpdatedAt);
}

using EnterpriseIT.Application.DTOs.Users;
using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Features.Users;

public static class UserMappings
{
    public static UserDto ToDto(this User u) =>
        new(u.Id, u.Username, u.Email, u.IsActive, u.Role, u.EmployeeId, u.Employee?.Name, u.CreatedAt);
}

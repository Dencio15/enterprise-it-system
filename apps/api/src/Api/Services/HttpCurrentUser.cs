using System.Security.Claims;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Api.Services;

public class HttpCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? User => accessor.HttpContext?.User;

    public Guid? Id => Guid.TryParse(User?.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
    public bool IsAdmin => User?.IsInRole(Roles.Admin) ?? false;
    public bool IsAgent => User?.IsInRole(Roles.Agent) ?? false;
    public bool SeesPay => IsAdmin || (User?.IsInRole(Roles.HR) ?? false);
}

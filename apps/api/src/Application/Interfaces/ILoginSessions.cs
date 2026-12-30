using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Application.DTOs.Auth;

namespace EnterpriseIT.Application.Interfaces;

public interface ILoginSessions
{
    Task<LoginResponse?> StartAsync(User user, CancellationToken ct);
}

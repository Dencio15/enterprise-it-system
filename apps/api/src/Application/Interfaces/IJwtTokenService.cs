using EnterpriseIT.Domain.Entities;

namespace EnterpriseIT.Application.Interfaces;

public interface IJwtTokenService
{
    string GenerateToken(User user, Guid sessionId, DateTimeOffset expiry);
    DateTimeOffset GetExpiry();
}

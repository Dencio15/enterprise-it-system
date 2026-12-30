namespace EnterpriseIT.Application.DTOs.Auth;

public record LoginResponse(string Token, DateTimeOffset ExpiresAt, string Username, string Role, Guid UserId, DateTimeOffset IdleUntil);

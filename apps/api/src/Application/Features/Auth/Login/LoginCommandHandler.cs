using EnterpriseIT.Application.DTOs.Auth;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Auth.Login;

public class LoginCommandHandler(
    IUserRepository userRepository,
    IJwtTokenService jwtTokenService,
    IPasswordHasher passwordHasher,
    IAuditService auditService) : IRequestHandler<LoginCommand, Result<LoginResponse>>
{
    public async Task<Result<LoginResponse>> Handle(LoginCommand request, CancellationToken ct)
    {
        var user = await userRepository.GetByUsernameAsync(request.Username, ct);

        if (user is null || !user.IsActive)
            return Result.Fail("Invalid username or password.");

        if (!passwordHasher.Verify(request.Password, user.PasswordHash))
            return Result.Fail("Invalid username or password.");

        var token = jwtTokenService.GenerateToken(user);
        var expiresAt = jwtTokenService.GetExpiry();

        await auditService.LogAsync(
            action: "Auth.Login",
            entityType: "User",
            entityId: user.Id,
            userId: user.Id,
            details: $"{{\"username\":\"{user.Username}\"}}",
            ct: ct);

        return Result.Ok(new LoginResponse(token, expiresAt, user.Username, user.Role));
    }
}

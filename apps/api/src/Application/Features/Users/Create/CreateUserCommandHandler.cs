using EnterpriseIT.Application.DTOs.Users;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.Create;

public class CreateUserCommandHandler(
    IUserRepository repo,
    IPasswordHasher hasher,
    IAuditService audit) : IRequestHandler<CreateUserCommand, Result<UserDto>>
{
    public async Task<Result<UserDto>> Handle(CreateUserCommand request, CancellationToken ct)
    {
        if (await repo.ExistsAsync(request.Username, request.Email, ct))
            return Result.Fail("Username or email already in use.");

        var hash = hasher.Hash(request.Password);
        var user = User.Create(request.Username, request.Email, hash);

        await repo.AddAsync(user, ct);
        await repo.SaveChangesAsync(ct);

        await audit.LogAsync("UserCreated", "User", user.Id, request.CreatedById,
            $"username={user.Username}", ct);

        return Result.Ok(new UserDto(user.Id, user.Username, user.Email, user.IsActive, user.CreatedAt));
    }
}

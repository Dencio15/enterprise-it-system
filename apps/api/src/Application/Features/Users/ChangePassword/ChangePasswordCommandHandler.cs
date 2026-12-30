using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.ChangePassword;

public class ChangePasswordCommandHandler(
    IUserRepository repo,
    IPasswordHasher hasher,
    ICurrentUser caller,
    IAuditService audit) : IRequestHandler<ChangePasswordCommand, Result>
{
    public async Task<Result> Handle(ChangePasswordCommand request, CancellationToken ct)
    {
        if (request.NewPassword.Length < 6)
            return Result.Fail("Password must be at least 6 characters.");

        var user = await repo.GetByIdAsync(request.UserId, ct);
        if (user is null) return Result.Fail("User not found.");

        if (user.Id == caller.Id)
        {
            if (!hasher.Verify(request.CurrentPassword ?? "", user.PasswordHash))
                return Result.Fail("Your current password is not correct.");
        }
        else if (!caller.IsAdmin)
        {
            return Result.Fail("Only an admin can change another user's password.");
        }

        user.ChangePassword(hasher.Hash(request.NewPassword));
        await repo.SaveChangesAsync(ct);

        await audit.LogAsync("PasswordChanged", "User", user.Id, request.RequestedById,
            $"username={user.Username}", ct);

        return Result.Ok();
    }
}

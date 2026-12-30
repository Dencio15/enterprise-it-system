using EnterpriseIT.Application.DTOs.Users;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.UpdateProfile;

public class UpdateProfileCommandHandler(
    IUserRepository repo,
    ICurrentUser caller,
    IAuditService audit) : IRequestHandler<UpdateProfileCommand, Result<UserDto>>
{
    public async Task<Result<UserDto>> Handle(UpdateProfileCommand request, CancellationToken ct)
    {
        if (request.UserId != caller.Id && !caller.IsAdmin)
            return Result.Fail("You can only change your own profile.");

        var username = request.Username.Trim();
        var email = request.Email.Trim();

        if (username.Length == 0) return Result.Fail("Username is required.");
        if (email.Length == 0) return Result.Fail("Email is required.");

        var user = await repo.GetByIdAsync(request.UserId, ct);
        if (user is null) return Result.Fail("User not found.");

        if (await repo.ExistsAsync(username, email, request.UserId, ct))
            return Result.Fail("Username or email already in use.");

        user.UpdateProfile(username, email);
        await repo.SaveChangesAsync(ct);

        await audit.LogAsync("ProfileUpdated", "User", user.Id, request.RequestedById,
            $"username={user.Username}", ct);

        var loaded = await repo.GetByIdWithEmployeeAsync(user.Id, ct);
        return Result.Ok(loaded!.ToDto());
    }
}

using EnterpriseIT.Application.DTOs.Users;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.GetAll;

public class GetUsersQueryHandler(IUserRepository repo, ICurrentUser caller)
    : IRequestHandler<GetUsersQuery, Result<IReadOnlyList<UserDto>>>
{
    public async Task<Result<IReadOnlyList<UserDto>>> Handle(GetUsersQuery request, CancellationToken ct)
    {
        var users = await repo.GetAllAsync(ct);
        var dtos = users
            // Everyone else only gets their own account, for the profile
            .Where(u => caller.IsAdmin || u.Id == caller.Id)
            .Select(u => u.ToDto())
            .ToList();
        return Result.Ok<IReadOnlyList<UserDto>>(dtos);
    }
}

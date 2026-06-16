using EnterpriseIT.Application.DTOs.Users;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.GetAll;

public class GetUsersQueryHandler(IUserRepository repo)
    : IRequestHandler<GetUsersQuery, Result<IReadOnlyList<UserDto>>>
{
    public async Task<Result<IReadOnlyList<UserDto>>> Handle(GetUsersQuery request, CancellationToken ct)
    {
        var users = await repo.GetAllAsync(ct);
        var dtos = users
            .Select(u => new UserDto(u.Id, u.Username, u.Email, u.IsActive, u.EmployeeId, u.Employee?.Name, u.CreatedAt))
            .ToList();
        return Result.Ok<IReadOnlyList<UserDto>>(dtos);
    }
}

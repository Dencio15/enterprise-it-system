using EnterpriseIT.Application.DTOs.Users;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.Create;

public class CreateUserCommandHandler(
    IUserRepository repo,
    IEmployeeRepository employeeRepo,
    IPasswordHasher hasher,
    IAuditService audit) : IRequestHandler<CreateUserCommand, Result<UserDto>>
{
    public async Task<Result<UserDto>> Handle(CreateUserCommand request, CancellationToken ct)
    {
        if (await repo.ExistsAsync(request.Username, request.Email, ct: ct))
            return Result.Fail("Username or email already in use.");

        if (request.EmployeeId.HasValue)
        {
            var emp = await employeeRepo.GetByIdAsync(request.EmployeeId.Value, ct);
            if (emp is null) return Result.Fail("Selected employee not found.");
        }

        var hash = hasher.Hash(request.Password);
        var user = User.Create(request.Username, request.Email, hash, request.EmployeeId);

        await repo.AddAsync(user, ct);
        await repo.SaveChangesAsync(ct);

        await audit.LogAsync("UserCreated", "User", user.Id, request.CreatedById,
            $"username={user.Username}", ct);

        var loaded = await repo.GetByIdWithEmployeeAsync(user.Id, ct);
        return Result.Ok(new UserDto(
            loaded!.Id, loaded.Username, loaded.Email, loaded.IsActive,
            loaded.EmployeeId, loaded.Employee?.Name, loaded.CreatedAt));
    }
}

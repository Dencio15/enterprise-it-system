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
        if (string.IsNullOrWhiteSpace(request.Username) || string.IsNullOrWhiteSpace(request.Email))
            return Result.Fail("Username and email are required.");
        if (request.Password.Length < 6)
            return Result.Fail("Password must be at least 6 characters.");
        if (!Roles.IsValid(request.Role))
            return Result.Fail("Choose a valid role.");

        if (await repo.ExistsAsync(request.Username, request.Email, ct: ct))
            return Result.Fail("Username or email already in use.");

        if (request.EmployeeId is not { } employeeId) return Result.Fail("Choose the employee this account is for.");
        var employee = await employeeRepo.GetByIdAsync(employeeId, ct);
        if (employee is null) return Result.Fail("Selected employee not found.");
        if (!employee.IsActive) return Result.Fail("This employee is inactive.");
        if (await repo.EmployeeHasAccountAsync(employeeId, ct)) return Result.Fail("This employee already has an account.");

        var hash = hasher.Hash(request.Password);
        var user = User.Create(request.Username, request.Email, hash, request.Role, request.EmployeeId);

        await repo.AddAsync(user, ct);
        await repo.SaveChangesAsync(ct);

        await audit.LogAsync("UserCreated", "User", user.Id, request.CreatedById,
            $"username={user.Username} role={user.Role} employee={employee.Name}", ct);

        var loaded = await repo.GetByIdWithEmployeeAsync(user.Id, ct);
        return Result.Ok(loaded!.ToDto());
    }
}

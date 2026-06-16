using EnterpriseIT.Application.DTOs.Users;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.Create;

public record CreateUserCommand(
    string Username,
    string Email,
    string Password,
    Guid? EmployeeId,
    Guid? CreatedById) : IRequest<Result<UserDto>>;

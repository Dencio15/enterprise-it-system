using EnterpriseIT.Application.DTOs.Users;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.UpdateProfile;

public record UpdateProfileCommand(
    Guid UserId,
    string Username,
    string Email,
    Guid? RequestedById) : IRequest<Result<UserDto>>;

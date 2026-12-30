using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.ChangePassword;

public record ChangePasswordCommand(
    Guid UserId,
    string NewPassword,
    string? CurrentPassword,
    Guid? RequestedById) : IRequest<Result>;

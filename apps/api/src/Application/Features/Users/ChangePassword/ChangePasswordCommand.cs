using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.ChangePassword;

public record ChangePasswordCommand(
    Guid UserId,
    string NewPassword,
    Guid? RequestedById) : IRequest<Result>;

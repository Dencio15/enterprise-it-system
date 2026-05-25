using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.Deactivate;

public record DeactivateUserCommand(Guid UserId, Guid? RequestedById) : IRequest<Result>;

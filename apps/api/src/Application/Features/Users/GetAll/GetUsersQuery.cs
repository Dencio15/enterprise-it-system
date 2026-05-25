using EnterpriseIT.Application.DTOs.Users;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Users.GetAll;

public record GetUsersQuery : IRequest<Result<IReadOnlyList<UserDto>>>;

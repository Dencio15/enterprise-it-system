using EnterpriseIT.Application.DTOs.Auth;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Auth.Login;

public record LoginCommand(string Username, string Password) : IRequest<Result<LoginResponse>>;

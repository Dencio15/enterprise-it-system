using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.EmailAction;

/// <summary>Without Confirm it only says what the link would do. Mail scanners open links, so opening must not decide anything.</summary>
public record EmailActionCommand(string Token, bool Confirm) : IRequest<Result<string>>;

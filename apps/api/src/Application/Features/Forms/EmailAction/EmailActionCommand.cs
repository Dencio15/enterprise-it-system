using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.EmailAction;

public record EmailActionCommand(string Token) : IRequest<Result<string>>;

using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Delete;

public record DeleteFormCommand(Guid FormId, Guid DeletedBy) : IRequest<Result>;

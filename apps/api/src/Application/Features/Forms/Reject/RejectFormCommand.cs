using EnterpriseIT.Application.DTOs.Forms;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Reject;

public record RejectFormCommand(Guid FormId, string? Note, Guid RejectedBy) : IRequest<Result<FormDto>>;

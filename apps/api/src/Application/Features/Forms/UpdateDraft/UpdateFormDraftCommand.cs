using EnterpriseIT.Application.DTOs.Forms;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.UpdateDraft;

public record UpdateFormDraftCommand(Guid FormId, string Title, string Payload, Guid? EmployeeId, Guid UpdatedBy)
    : IRequest<Result<FormDto>>;

using EnterpriseIT.Application.DTOs.Forms;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Submit;

public record SubmitFormCommand(Guid FormId, Guid SubmittedBy) : IRequest<Result<FormDto>>;

using EnterpriseIT.Application.DTOs.Forms;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Approve;

public record ApproveFormCommand(Guid FormId, string? Note, Guid? ApprovedBy) : IRequest<Result<FormDto>>;

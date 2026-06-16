using EnterpriseIT.Application.DTOs.Forms;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Create;

public record CreateFormCommand(string Type, string Title, string Payload, Guid? EmployeeId, Guid CreatedBy)
    : IRequest<Result<FormDto>>;

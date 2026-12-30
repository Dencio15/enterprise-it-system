using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using FormEntity = EnterpriseIT.Domain.Entities.Form;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Create;

public class CreateFormCommandHandler(IFormRepository repo, IAuditService audit)
    : IRequestHandler<CreateFormCommand, Result<FormDto>>
{
    private static readonly string[] ValidTypes = ["hardware_request", "software_request", "leave_request", "custom"];

    public async Task<Result<FormDto>> Handle(CreateFormCommand request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return Result.Fail<FormDto>("Title is required.");
        if (!ValidTypes.Contains(request.Type))
            return Result.Fail<FormDto>("Invalid form type.");

        var form = FormEntity.Create(request.Type, request.Title.Trim(), request.Payload, request.EmployeeId, request.CreatedBy);
        await repo.AddAsync(form, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Form.Created", "Form", form.Id, request.CreatedBy, $"type={form.Type},title={form.Title}", ct);

        return Result.Ok(form.ToDto());
    }
}

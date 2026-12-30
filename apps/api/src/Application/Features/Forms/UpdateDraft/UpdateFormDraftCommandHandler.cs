using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.UpdateDraft;

public class UpdateFormDraftCommandHandler(IFormRepository repo, IAuditService audit)
    : IRequestHandler<UpdateFormDraftCommand, Result<FormDto>>
{
    public async Task<Result<FormDto>> Handle(UpdateFormDraftCommand request, CancellationToken ct)
    {
        var form = await repo.GetByIdWithEmployeeAsync(request.FormId, ct);
        if (form is null) return Result.Fail<FormDto>("Form not found.");
        if (form.Status != "Draft") return Result.Fail<FormDto>("Only Draft forms can be edited.");
        if (string.IsNullOrWhiteSpace(request.Title)) return Result.Fail<FormDto>("Title is required.");

        form.UpdateDraft(request.Title.Trim(), request.Payload, request.EmployeeId);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Form.Updated", "Form", form.Id, request.UpdatedBy, $"title={form.Title}", ct);

        return Result.Ok(form.ToDto());
    }
}

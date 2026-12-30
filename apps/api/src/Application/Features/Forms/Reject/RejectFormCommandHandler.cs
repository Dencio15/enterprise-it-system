using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Reject;

public class RejectFormCommandHandler(IFormRepository repo, IAuditService audit)
    : IRequestHandler<RejectFormCommand, Result<FormDto>>
{
    public async Task<Result<FormDto>> Handle(RejectFormCommand request, CancellationToken ct)
    {
        var form = await repo.GetByIdWithEmployeeAsync(request.FormId, ct);
        if (form is null) return Result.Fail<FormDto>("Form not found.");
        if (form.Status != "PendingApproval") return Result.Fail<FormDto>("Only Pending Approval forms can be rejected.");

        form.Reject(request.Note);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Form.Rejected", "Form", form.Id, request.RejectedBy, $"note={request.Note}", ct);

        return Result.Ok(form.ToDto());
    }
}

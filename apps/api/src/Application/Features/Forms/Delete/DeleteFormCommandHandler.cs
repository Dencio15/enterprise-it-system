using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Delete;

public class DeleteFormCommandHandler(IFormRepository repo, IAuditService audit)
    : IRequestHandler<DeleteFormCommand, Result>
{
    public async Task<Result> Handle(DeleteFormCommand request, CancellationToken ct)
    {
        var form = await repo.GetByIdAsync(request.FormId, ct);
        if (form is null) return Result.Fail("Form not found.");
        if (form.Status != "Draft") return Result.Fail("Only Draft forms can be deleted.");

        await repo.DeleteAsync(form, ct);
        await repo.SaveChangesAsync(ct);
        await audit.LogAsync("Form.Deleted", "Form", form.Id, request.DeletedBy, $"title={form.Title}", ct);

        return Result.Ok();
    }
}

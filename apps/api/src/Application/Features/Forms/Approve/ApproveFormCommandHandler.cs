using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Approve;

public class ApproveFormCommandHandler(
    IFormRepository repo,
    IUserRepository userRepo,
    IUserSettingsRepository settingsRepo,
    IEmailService emailService,
    IAuditService audit)
    : IRequestHandler<ApproveFormCommand, Result<FormDto>>
{
    public async Task<Result<FormDto>> Handle(ApproveFormCommand request, CancellationToken ct)
    {
        var form = await repo.GetByIdWithEmployeeAsync(request.FormId, ct);
        if (form is null) return Result.Fail<FormDto>("Form not found.");
        if (form.Status != "PendingApproval") return Result.Fail<FormDto>("Only Pending Approval forms can be approved.");

        // Resolve approver's last name from linked employee
        string? approvedByName = null;
        if (request.ApprovedBy.HasValue)
        {
            var approver = await userRepo.GetByIdWithEmployeeAsync(request.ApprovedBy.Value, ct);
            if (approver?.Employee?.Name is { } fullName)
                approvedByName = ExtractLastName(fullName);
        }

        form.Approve(request.Note, approvedByName);
        await repo.SaveChangesAsync(ct);

        // Employee email notification skipped — Employee no longer stores an email address.

        await audit.LogAsync("Form", "Approved", form.Id, request.ApprovedBy, $"approvedBy={approvedByName}", ct);

        return Result.Ok(form.ToDto());
    }

    private static string ExtractLastName(string fullName)
    {
        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length > 0 ? parts[^1] : fullName;
    }
}

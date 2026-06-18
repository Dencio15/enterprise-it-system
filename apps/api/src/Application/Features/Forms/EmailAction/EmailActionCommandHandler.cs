using EnterpriseIT.Application.Interfaces;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.EmailAction;

public class EmailActionCommandHandler(
    IFormActionTokenRepository tokenRepo,
    IFormRepository formRepo,
    IUserRepository userRepo,
    IUserSettingsRepository settingsRepo,
    IEmailService emailService,
    IAuditService audit)
    : IRequestHandler<EmailActionCommand, Result<string>>
{
    public async Task<Result<string>> Handle(EmailActionCommand request, CancellationToken ct)
    {
        var token = await tokenRepo.GetByTokenAsync(request.Token, ct);
        if (token is null) return Result.Fail<string>("Invalid or unknown link.");
        if (token.IsExpired) return Result.Fail<string>("This link has expired.");
        if (token.IsUsed) return Result.Fail<string>("This link has already been used.");

        var form = await formRepo.GetByIdWithEmployeeAsync(token.FormId, ct);
        if (form is null) return Result.Fail<string>("The associated form no longer exists.");
        if (form.Status != "PendingApproval")
            return Result.Fail<string>($"This form is already in '{form.Status}' status and cannot be changed via this link.");

        // Resolve approver name from submitter's linked employee
        string? approvedByName = null;
        if (token.SubmitterUserId.HasValue)
        {
            var submitter = await userRepo.GetByIdWithEmployeeAsync(token.SubmitterUserId.Value, ct);
            if (submitter?.Employee?.Name is { } fullName)
                approvedByName = ExtractLastName(fullName);
        }

        token.MarkUsed();

        if (token.Action == "approve")
        {
            form.Approve(note: null, approvedByName: approvedByName);
            await formRepo.SaveChangesAsync(ct);
            await tokenRepo.SaveChangesAsync(ct);
            await audit.LogAsync("Form", "ApprovedViaEmail", form.Id, token.SubmitterUserId, $"approvedBy={approvedByName}", ct);

            // Notify the employee in the To field
            await TrySendApprovalEmailToEmployee(form, approvedByName, token.SubmitterUserId, ct);

            return Result.Ok($"Form \"{form.Title}\" has been approved.");
        }
        else
        {
            form.Reject(note: "Denied via email.");
            await formRepo.SaveChangesAsync(ct);
            await tokenRepo.SaveChangesAsync(ct);
            await audit.LogAsync("Form", "DeniedViaEmail", form.Id, token.SubmitterUserId, "", ct);
            return Result.Ok($"Form \"{form.Title}\" has been denied.");
        }
    }

    private static Task TrySendApprovalEmailToEmployee(
        Domain.Entities.Form form, string? approvedByName, Guid? submitterUserId, CancellationToken ct)
    {
        // Employee email notification skipped — Employee no longer stores an email address.
        return Task.CompletedTask;
    }

    private static string ExtractLastName(string fullName)
    {
        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length > 0 ? parts[^1] : fullName;
    }
}

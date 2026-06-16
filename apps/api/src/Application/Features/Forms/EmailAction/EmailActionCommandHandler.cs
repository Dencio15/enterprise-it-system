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

    private async Task TrySendApprovalEmailToEmployee(
        Domain.Entities.Form form, string? approvedByName, Guid? submitterUserId, CancellationToken ct)
    {
        if (form.Employee is null || string.IsNullOrEmpty(form.Employee.Email)) return;
        if (!submitterUserId.HasValue) return;

        var settings = await settingsRepo.GetByUserIdAsync(submitterUserId.Value, ct);
        if (settings?.GmailSender is null || settings.GmailAppPass is null) return;

        var sigLine = approvedByName is not null
            ? $"<p style='font-family:Georgia,serif;font-style:italic;font-size:16px;margin-top:24px;'>{approvedByName}</p>"
            : "";

        var html = $"""
            <!DOCTYPE html><html><body style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;">
            <h2 style="color:#16a34a;">Form Approved</h2>
            <p>Your form request has been <strong>approved</strong>.</p>
            <p><strong>Form:</strong> {form.Title}<br><strong>Type:</strong> {form.Type.Replace("_", " ")}</p>
            {sigLine}
            <p style="color:#64748b;font-size:12px;margin-top:24px;">Enterprise IT System</p>
            </body></html>
            """;

        await emailService.SendAsync(
            fromEmail: settings.GmailSender,
            appPassword: settings.GmailAppPass,
            toEmail: form.Employee.Email,
            subject: $"[Approved] {form.Title}",
            htmlBody: html,
            ct: ct);
    }

    private static string ExtractLastName(string fullName)
    {
        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length > 0 ? parts[^1] : fullName;
    }
}

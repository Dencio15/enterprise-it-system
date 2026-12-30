using System.Net;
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
    ISecretProtector protector,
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

        // Notify employee if they have an email
        if (form.EmployeeId.HasValue && !string.IsNullOrEmpty(form.Employee?.Email) && request.ApprovedBy.HasValue)
        {
            var settings = await settingsRepo.GetByUserIdAsync(request.ApprovedBy.Value, ct);
            var appPassword = protector.Reveal(settings?.GmailAppPass);
            if (settings?.GmailSender is not null && appPassword is not null)
            {
                var noteSection = string.IsNullOrEmpty(request.Note) ? "" : $"<br><br><strong>Note:</strong> {WebUtility.HtmlEncode(request.Note)}";
                var sigLine = approvedByName is not null
                    ? $"<p style='font-family:Georgia,serif;font-style:italic;font-size:16px;margin-top:24px;'>{WebUtility.HtmlEncode(approvedByName)}</p>"
                    : "";
                var html = $"""
                    <!DOCTYPE html><html><body style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;">
                    <h2 style="color:#16a34a;">Form Approved</h2>
                    <p>Your form request has been <strong>approved</strong>.</p>
                    <p><strong>Form:</strong> {WebUtility.HtmlEncode(form.Title)}<br><strong>Type:</strong> {form.Type.Replace("_", " ")}{noteSection}</p>
                    {sigLine}
                    <p style="color:#64748b;font-size:12px;margin-top:24px;">Enterprise IT System</p>
                    </body></html>
                    """;

                // The form is approved already; a mail problem must not look like a failed approval
                try
                {
                    await emailService.SendAsync(
                        fromEmail: settings.GmailSender,
                        appPassword: appPassword,
                        toEmail: form.Employee.Email,
                        subject: $"[Approved] {form.Title}",
                        htmlBody: html,
                        ct: ct);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    await audit.LogAsync("Form.NotifyFailed", "Form", form.Id, request.ApprovedBy, "approval email to employee not sent", ct);
                }
            }
        }

        await audit.LogAsync("Form.Approved", "Form", form.Id, request.ApprovedBy, $"approvedBy={approvedByName}", ct);

        return Result.Ok(form.ToDto());
    }

    private static string ExtractLastName(string fullName)
    {
        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return parts.Length > 0 ? parts[^1] : fullName;
    }
}

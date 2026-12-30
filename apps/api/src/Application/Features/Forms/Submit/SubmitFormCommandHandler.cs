using System.Net;
using System.Security.Cryptography;
using EnterpriseIT.Application.DTOs.Forms;
using EnterpriseIT.Application.Interfaces;
using EnterpriseIT.Domain.Entities;
using FluentResults;
using MediatR;

namespace EnterpriseIT.Application.Features.Forms.Submit;

public class SubmitFormCommandHandler(
    IFormRepository repo,
    IFormActionTokenRepository tokenRepo,
    IUserSettingsRepository settingsRepo,
    IUserRepository userRepo,
    IEmailService emailService,
    IPdfService pdfService,
    ISecretProtector protector,
    FormApprovalOptions options,
    IAuditService audit)
    : IRequestHandler<SubmitFormCommand, Result<FormDto>>
{
    public async Task<Result<FormDto>> Handle(SubmitFormCommand request, CancellationToken ct)
    {
        var form = await repo.GetByIdWithEmployeeAsync(request.FormId, ct);
        if (form is null) return Result.Fail<FormDto>("Form not found.");
        if (form.Status != "Draft") return Result.Fail<FormDto>("Only Draft forms can be submitted.");

        var settings = await settingsRepo.GetByUserIdAsync(request.SubmittedBy, ct);
        var appPassword = protector.Reveal(settings?.GmailAppPass);
        if (settings is null || string.IsNullOrEmpty(settings.GmailSender) || string.IsNullOrEmpty(appPassword))
            return Result.Fail<FormDto>("Gmail credentials not configured. Go to Settings to add them.");

        if (string.IsNullOrWhiteSpace(options.ApproverEmail))
            return Result.Fail<FormDto>("No approver email is set. Add Forms:ApproverEmail to the server's appsettings.json.");

        // Generate one-time approve / deny tokens
        var approveToken = GenerateToken();
        var denyToken = GenerateToken();

        var apiBase = options.PublicUrl.TrimEnd('/');
        var approveUrl = $"{apiBase}/api/forms/email-action?token={approveToken}";
        var denyUrl    = $"{apiBase}/api/forms/email-action?token={denyToken}";

        // Generate PDF
        byte[]? pdfBytes = null;
        try { pdfBytes = pdfService.GenerateFormPdf(form); } catch { /* non-fatal */ }

        var typeLabel = form.Type.Replace("_", " ");
        var htmlBody = BuildApprovalEmail(
            WebUtility.HtmlEncode(form.Title), WebUtility.HtmlEncode(typeLabel), WebUtility.HtmlEncode(form.Employee?.Name), approveUrl, denyUrl);

        // Email first: if it cannot be sent, the form stays a draft and can be submitted again
        try
        {
            await emailService.SendAsync(
                fromEmail: settings.GmailSender,
                appPassword: appPassword,
                toEmail: options.ApproverEmail,
                subject: $"[Approval Required] {form.Title}",
                htmlBody: htmlBody,
                attachmentBytes: pdfBytes,
                attachmentName: pdfBytes is not null ? $"Form_{form.Id:N}.pdf" : null,
                ct: ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            return Result.Fail<FormDto>("The approval email could not be sent, so the form is still a draft. Check your Gmail settings.");
        }

        await tokenRepo.AddAsync(FormActionToken.Create(form.Id, approveToken, "approve", request.SubmittedBy), ct);
        await tokenRepo.AddAsync(FormActionToken.Create(form.Id, denyToken, "deny", request.SubmittedBy), ct);
        await tokenRepo.SaveChangesAsync(ct);
        form.SubmitForApproval();
        await repo.SaveChangesAsync(ct);

        await audit.LogAsync("Form.Submitted", "Form", form.Id, request.SubmittedBy, "approval email sent", ct);

        return Result.Ok(form.ToDto());
    }

    private static string GenerateToken() =>
        Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLower();

    private static string BuildApprovalEmail(string title, string type, string? employee, string approveUrl, string denyUrl)
    {
        var empRow = employee is not null
            ? $"<tr><td style='padding:4px 0;color:#64748b;font-size:13px;'>Employee</td><td style='padding:4px 0 4px 16px;color:#1e293b;font-size:13px;'>{employee}</td></tr>"
            : "";

        return $"""
            <!DOCTYPE html>
            <html>
            <head><meta charset="UTF-8"></head>
            <body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 0;">
                <tr><td align="center">
                  <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08);">
                    <!-- Header -->
                    <tr><td style="background:#1e40af;padding:24px 32px;">
                      <p style="margin:0;color:#ffffff;font-size:11px;font-weight:600;letter-spacing:1px;text-transform:uppercase;">Enterprise IT System</p>
                      <h1 style="margin:4px 0 0;color:#ffffff;font-size:20px;font-weight:700;">Form Approval Request</h1>
                    </td></tr>
                    <!-- Body -->
                    <tr><td style="padding:32px;">
                      <p style="margin:0 0 20px;color:#475569;font-size:14px;">A new form has been submitted and requires your approval.</p>
                      <table cellpadding="0" cellspacing="0" style="background:#f8fafc;border-radius:8px;padding:16px;width:100%;border:1px solid #e2e8f0;">
                        <tr><td style="padding:4px 0;color:#64748b;font-size:13px;">Form Title</td><td style="padding:4px 0 4px 16px;color:#1e293b;font-size:13px;font-weight:600;">{title}</td></tr>
                        <tr><td style="padding:4px 0;color:#64748b;font-size:13px;">Type</td><td style="padding:4px 0 4px 16px;color:#1e293b;font-size:13px;text-transform:capitalize;">{type}</td></tr>
                        {empRow}
                      </table>
                      <p style="margin:24px 0 8px;color:#475569;font-size:13px;">Please review the attached PDF and take action:</p>
                      <!-- Action buttons -->
                      <table cellpadding="0" cellspacing="0" style="margin:16px 0;">
                        <tr>
                          <td style="padding-right:12px;">
                            <a href="{approveUrl}" style="display:inline-block;background:#16a34a;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">✓ Approve</a>
                          </td>
                          <td>
                            <a href="{denyUrl}" style="display:inline-block;background:#dc2626;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:14px;font-weight:600;">✗ Deny</a>
                          </td>
                        </tr>
                      </table>
                      <p style="margin:20px 0 0;color:#94a3b8;font-size:11px;">These links expire in 7 days. Do not share them.</p>
                    </td></tr>
                  </table>
                </td></tr>
              </table>
            </body>
            </html>
            """;
    }
}

namespace EnterpriseIT.Application.Interfaces;

public interface IEmailService
{
    Task SendAsync(
        string fromEmail,
        string appPassword,
        string toEmail,
        string subject,
        string? textBody = null,
        string? htmlBody = null,
        byte[]? attachmentBytes = null,
        string? attachmentName = null,
        CancellationToken ct = default);
}

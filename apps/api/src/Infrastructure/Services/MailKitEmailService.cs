using EnterpriseIT.Application.Interfaces;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace EnterpriseIT.Infrastructure.Services;

public class MailKitEmailService : IEmailService
{
    public async Task SendAsync(
        string fromEmail,
        string appPassword,
        string toEmail,
        string subject,
        string? textBody = null,
        string? htmlBody = null,
        byte[]? attachmentBytes = null,
        string? attachmentName = null,
        CancellationToken ct = default)
    {
        var message = new MimeMessage();
        message.From.Add(MailboxAddress.Parse(fromEmail));
        message.To.Add(MailboxAddress.Parse(toEmail));
        message.Subject = subject;

        var builder = new BodyBuilder();
        if (htmlBody is not null)
            builder.HtmlBody = htmlBody;
        if (textBody is not null)
            builder.TextBody = textBody;
        if (attachmentBytes is not null && attachmentName is not null)
            builder.Attachments.Add(attachmentName, attachmentBytes, new ContentType("application", "pdf"));

        message.Body = builder.ToMessageBody();

        using var client = new SmtpClient();
        await client.ConnectAsync("smtp.gmail.com", 587, SecureSocketOptions.StartTls, ct);
        await client.AuthenticateAsync(fromEmail, appPassword, ct);
        await client.SendAsync(message, ct);
        await client.DisconnectAsync(true, ct);
    }
}

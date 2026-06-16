namespace EnterpriseIT.Domain.Entities;

public class UserSettings
{
    public Guid UserId { get; private set; }
    public string? GmailSender { get; private set; }
    public string? GmailAppPass { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    private UserSettings() { }

    public static UserSettings Create(Guid userId, string? gmailSender, string? gmailAppPass)
    {
        return new UserSettings
        {
            UserId = userId,
            GmailSender = gmailSender,
            GmailAppPass = gmailAppPass,
            UpdatedAt = DateTimeOffset.UtcNow
        };
    }

    public void Update(string? gmailSender, string? gmailAppPass)
    {
        GmailSender = gmailSender;
        GmailAppPass = gmailAppPass;
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}

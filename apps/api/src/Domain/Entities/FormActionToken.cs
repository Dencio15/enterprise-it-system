namespace EnterpriseIT.Domain.Entities;

public class FormActionToken
{
    public Guid Id { get; private set; }
    public Guid FormId { get; private set; }
    public string Token { get; private set; } = default!;
    public string Action { get; private set; } = default!; // "approve" | "deny"
    public Guid? SubmitterUserId { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? UsedAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public Form? Form { get; private set; }

    private FormActionToken() { }

    public static FormActionToken Create(Guid formId, string token, string action, Guid? submitterUserId)
    {
        return new FormActionToken
        {
            Id = Guid.NewGuid(),
            FormId = formId,
            Token = token,
            Action = action,
            SubmitterUserId = submitterUserId,
            ExpiresAt = DateTimeOffset.UtcNow.AddDays(7),
            CreatedAt = DateTimeOffset.UtcNow
        };
    }

    public bool IsExpired => DateTimeOffset.UtcNow > ExpiresAt;
    public bool IsUsed => UsedAt.HasValue;
    public void MarkUsed() => UsedAt = DateTimeOffset.UtcNow;
}

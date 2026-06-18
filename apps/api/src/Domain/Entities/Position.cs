namespace EnterpriseIT.Domain.Entities;

public class Position
{
    public Guid Id { get; private set; }
    public string Name { get; private set; } = default!;
    public DateTimeOffset CreatedAt { get; private set; }

    private Position() { }

    public static Position Create(string name) => new()
    {
        Id = Guid.NewGuid(),
        Name = name.Trim(),
        CreatedAt = DateTimeOffset.UtcNow,
    };
}

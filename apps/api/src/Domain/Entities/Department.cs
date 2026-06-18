namespace EnterpriseIT.Domain.Entities;

public class Department
{
    public Guid Id { get; private set; }
    public string Name { get; private set; } = default!;
    public DateTimeOffset CreatedAt { get; private set; }

    private Department() { }

    public static Department Create(string name) => new()
    {
        Id = Guid.NewGuid(),
        Name = name.Trim(),
        CreatedAt = DateTimeOffset.UtcNow,
    };
}

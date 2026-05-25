namespace EnterpriseIT.Domain.Entities;

public class Employee
{
    public Guid Id { get; private set; }
    public string Name { get; private set; } = default!;
    public string? Department { get; private set; }
    public string? Email { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    private Employee() { }

    public static Employee Create(string name, string? department, string? email)
    {
        return new Employee
        {
            Id = Guid.NewGuid(),
            Name = name,
            Department = department,
            Email = email,
            CreatedAt = DateTimeOffset.UtcNow
        };
    }

    public void Update(string name, string? department, string? email)
    {
        Name = name;
        Department = department;
        Email = email;
    }
}

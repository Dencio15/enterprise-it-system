namespace EnterpriseIT.Domain.Entities;

public class User
{
    public Guid Id { get; private set; }
    public string Username { get; private set; } = default!;
    public string Email { get; private set; } = default!;
    public string PasswordHash { get; private set; } = default!;
    public bool IsActive { get; private set; }
    public string Role { get; private set; } = default!;
    public Guid? EmployeeId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }

    public Employee? Employee { get; private set; }

    private User() { }

    public static User Create(string username, string email, string passwordHash, string role, Guid? employeeId = null)
    {
        return new User
        {
            Id = Guid.NewGuid(),
            Username = username,
            Email = email,
            PasswordHash = passwordHash,
            IsActive = true,
            Role = role,
            EmployeeId = employeeId,
            CreatedAt = DateTimeOffset.UtcNow
        };
    }

    public void Deactivate() => IsActive = false;
    public void Activate()   => IsActive = true;
    public void SetRole(string role) => Role = role;
    public void ChangePassword(string newHash) => PasswordHash = newHash;

    public void UpdateProfile(string username, string email)
    {
        Username = username;
        Email = email;
    }

    public void LinkEmployee(Guid? employeeId) => EmployeeId = employeeId;
}

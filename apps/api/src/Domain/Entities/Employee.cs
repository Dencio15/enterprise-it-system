namespace EnterpriseIT.Domain.Entities;

public class Employee
{
    public Guid Id { get; private set; }
    public string FirstName { get; private set; } = default!;
    public string LastName { get; private set; } = default!;
    public string Email { get; private set; } = default!;
    public string Role { get; private set; } = "employee";
    public string Status { get; private set; } = "active";

    // Work / position
    public string? Position { get; private set; }
    public string? Department { get; private set; }
    public string? SalaryType { get; private set; }
    public decimal? SalaryRate { get; private set; }
    public decimal? CommissionRate { get; private set; }

    // Financial tracking (cached)
    public decimal Balance { get; private set; } = 0;
    public decimal OutstandingDebt { get; private set; } = 0;

    // Employment
    public DateOnly? HireDate { get; private set; }
    public DateOnly? TerminationDate { get; private set; }
    public string? Notes { get; private set; }
    public bool IsActive { get; private set; } = true;

    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    // Computed — not stored in DB
    public string Name => $"{FirstName} {LastName}".Trim();

    private Employee() { }

    public static Employee Create(
        string firstName, string lastName, string email,
        string? role = null, string? status = null,
        string? position = null, string? department = null,
        string? salaryType = null, decimal? salaryRate = null, decimal? commissionRate = null,
        DateOnly? hireDate = null, DateOnly? terminationDate = null, string? notes = null)
    {
        return new Employee
        {
            Id = Guid.NewGuid(),
            FirstName = firstName.Trim(),
            LastName = lastName.Trim(),
            Email = email.Trim(),
            Role = role?.Trim() ?? "employee",
            Status = status?.Trim() ?? "active",
            Position = position?.Trim(),
            Department = department?.Trim(),
            SalaryType = salaryType?.Trim(),
            SalaryRate = salaryRate,
            CommissionRate = commissionRate,
            HireDate = hireDate,
            TerminationDate = terminationDate,
            Notes = notes?.Trim(),
            IsActive = true,
            Balance = 0,
            OutstandingDebt = 0,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
    }

    public void Update(
        string firstName, string lastName, string email,
        string? role, string? status,
        string? position, string? department,
        string? salaryType, decimal? salaryRate, decimal? commissionRate,
        DateOnly? hireDate, DateOnly? terminationDate, string? notes, bool isActive)
    {
        FirstName = firstName.Trim();
        LastName = lastName.Trim();
        Email = email.Trim();
        Role = role?.Trim() ?? "employee";
        Status = status?.Trim() ?? "active";
        Position = position?.Trim();
        Department = department?.Trim();
        SalaryType = salaryType?.Trim();
        SalaryRate = salaryRate;
        CommissionRate = commissionRate;
        HireDate = hireDate;
        TerminationDate = terminationDate;
        Notes = notes?.Trim();
        IsActive = isActive;
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}

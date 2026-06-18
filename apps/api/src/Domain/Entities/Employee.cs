namespace EnterpriseIT.Domain.Entities;

public class Employee
{
    public Guid Id { get; private set; }
    public string FirstName { get; private set; } = default!;
    public string? MiddleName { get; private set; }
    public string LastName { get; private set; } = default!;
    public string? Suffix { get; private set; }
    public string? Phone { get; private set; }
    public DateOnly? DateOfBirth { get; private set; }
    public string? Gender { get; private set; }
    public string? MaritalStatus { get; private set; }
    public string? Address { get; private set; }
    public string? EmergencyContactName { get; private set; }
    public string? EmergencyContactPhone { get; private set; }
    public DateOnly? HireDate { get; private set; }
    public string EmploymentStatus { get; private set; } = "Active";
    public string? EmploymentType { get; private set; }
    public Guid? DepartmentId { get; private set; }
    public Guid? PositionId { get; private set; }
    public string? ProfilePhoto { get; private set; }

    public Department? Department { get; private set; }
    public Position? Position { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    // Computed — not stored in DB
    public string Name => $"{FirstName} {MiddleName} {LastName}".Replace("  ", " ").Trim();

    private Employee() { }

    public static Employee Create(
        string firstName, string lastName,
        string? middleName = null, string? suffix = null,
        string? phone = null, DateOnly? dateOfBirth = null,
        string? gender = null, string? maritalStatus = null,
        string? address = null,
        string? emergencyContactName = null, string? emergencyContactPhone = null,
        DateOnly? hireDate = null, string? employmentStatus = null,
        string? employmentType = null,
        Guid? departmentId = null, Guid? positionId = null,
        string? profilePhoto = null)
    {
        return new Employee
        {
            Id = Guid.NewGuid(),
            FirstName = firstName.Trim(),
            MiddleName = middleName?.Trim(),
            LastName = lastName.Trim(),
            Suffix = suffix?.Trim(),
            Phone = phone?.Trim(),
            DateOfBirth = dateOfBirth,
            Gender = gender?.Trim(),
            MaritalStatus = maritalStatus?.Trim(),
            Address = address?.Trim(),
            EmergencyContactName = emergencyContactName?.Trim(),
            EmergencyContactPhone = emergencyContactPhone?.Trim(),
            HireDate = hireDate,
            EmploymentStatus = employmentStatus?.Trim() ?? "Active",
            EmploymentType = employmentType?.Trim(),
            DepartmentId = departmentId,
            PositionId = positionId,
            ProfilePhoto = profilePhoto?.Trim(),
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
    }

    public void Update(
        string firstName, string lastName,
        string? middleName, string? suffix,
        string? phone, DateOnly? dateOfBirth,
        string? gender, string? maritalStatus,
        string? address,
        string? emergencyContactName, string? emergencyContactPhone,
        DateOnly? hireDate, string? employmentStatus,
        string? employmentType,
        Guid? departmentId, Guid? positionId,
        string? profilePhoto)
    {
        FirstName = firstName.Trim();
        MiddleName = middleName?.Trim();
        LastName = lastName.Trim();
        Suffix = suffix?.Trim();
        Phone = phone?.Trim();
        DateOfBirth = dateOfBirth;
        Gender = gender?.Trim();
        MaritalStatus = maritalStatus?.Trim();
        Address = address?.Trim();
        EmergencyContactName = emergencyContactName?.Trim();
        EmergencyContactPhone = emergencyContactPhone?.Trim();
        HireDate = hireDate;
        EmploymentStatus = employmentStatus?.Trim() ?? "Active";
        EmploymentType = employmentType?.Trim();
        DepartmentId = departmentId;
        PositionId = positionId;
        ProfilePhoto = profilePhoto?.Trim();
        UpdatedAt = DateTimeOffset.UtcNow;
    }
}

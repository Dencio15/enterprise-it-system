using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class EmployeeConfiguration : IEntityTypeConfiguration<Employee>
{
    public void Configure(EntityTypeBuilder<Employee> builder)
    {
        builder.ToTable("employees");

        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).HasColumnName("id");

        builder.Ignore(e => e.Name);

        builder.Property(e => e.FirstName).HasColumnName("first_name").HasMaxLength(100).IsRequired();
        builder.Property(e => e.MiddleName).HasColumnName("middle_name").HasMaxLength(100);
        builder.Property(e => e.LastName).HasColumnName("last_name").HasMaxLength(100).IsRequired();
        builder.Property(e => e.Suffix).HasColumnName("suffix").HasMaxLength(20);
        builder.Property(e => e.Phone).HasColumnName("phone").HasMaxLength(30);
        builder.Property(e => e.DateOfBirth).HasColumnName("date_of_birth");
        builder.Property(e => e.Gender).HasColumnName("gender").HasMaxLength(20);
        builder.Property(e => e.MaritalStatus).HasColumnName("marital_status").HasMaxLength(30);
        builder.Property(e => e.Address).HasColumnName("address");
        builder.Property(e => e.EmergencyContactName).HasColumnName("emergency_contact_name").HasMaxLength(255);
        builder.Property(e => e.EmergencyContactPhone).HasColumnName("emergency_contact_phone").HasMaxLength(30);
        builder.Property(e => e.HireDate).HasColumnName("hire_date");
        builder.Property(e => e.EmploymentStatus).HasColumnName("employment_status").HasMaxLength(30).HasDefaultValue("Active").IsRequired();
        builder.Property(e => e.EmploymentType).HasColumnName("employment_type").HasMaxLength(30);
        builder.Property(e => e.DepartmentId).HasColumnName("department_id");
        builder.Property(e => e.PositionId).HasColumnName("position_id");
        builder.Property(e => e.ProfilePhoto).HasColumnName("profile_photo");
        builder.Property(e => e.CreatedAt).HasColumnName("created_at");
        builder.Property(e => e.UpdatedAt).HasColumnName("updated_at");

        builder.HasOne(e => e.Department)
               .WithMany()
               .HasForeignKey(e => e.DepartmentId)
               .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(e => e.Position)
               .WithMany()
               .HasForeignKey(e => e.PositionId)
               .OnDelete(DeleteBehavior.SetNull);
    }
}

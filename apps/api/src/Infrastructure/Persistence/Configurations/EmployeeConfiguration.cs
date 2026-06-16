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

        // Ignore computed property — not in DB
        builder.Ignore(e => e.Name);

        builder.Property(e => e.FirstName).HasColumnName("first_name").HasMaxLength(100).IsRequired();
        builder.Property(e => e.LastName).HasColumnName("last_name").HasMaxLength(100).IsRequired();
        builder.Property(e => e.Email).HasColumnName("email").HasMaxLength(255).IsRequired();
        builder.Property(e => e.Role).HasColumnName("role").HasMaxLength(50).HasDefaultValue("employee").IsRequired();
        builder.Property(e => e.Status).HasColumnName("status").HasMaxLength(20).HasDefaultValue("active").IsRequired();
        builder.Property(e => e.Position).HasColumnName("position").HasMaxLength(255);
        builder.Property(e => e.Department).HasColumnName("department").HasMaxLength(100);
        builder.Property(e => e.SalaryType).HasColumnName("salary_type").HasMaxLength(50);
        builder.Property(e => e.SalaryRate).HasColumnName("salary_rate").HasPrecision(18, 4);
        builder.Property(e => e.CommissionRate).HasColumnName("commission_rate").HasPrecision(18, 4);
        builder.Property(e => e.Balance).HasColumnName("balance").HasPrecision(18, 4).HasDefaultValue(0m).IsRequired();
        builder.Property(e => e.OutstandingDebt).HasColumnName("outstanding_debt").HasPrecision(18, 4).HasDefaultValue(0m).IsRequired();
        builder.Property(e => e.HireDate).HasColumnName("hire_date");
        builder.Property(e => e.TerminationDate).HasColumnName("termination_date");
        builder.Property(e => e.Notes).HasColumnName("notes");
        builder.Property(e => e.IsActive).HasColumnName("is_active").HasDefaultValue(true).IsRequired();
        builder.Property(e => e.CreatedAt).HasColumnName("created_at");
        builder.Property(e => e.UpdatedAt).HasColumnName("updated_at");
    }
}

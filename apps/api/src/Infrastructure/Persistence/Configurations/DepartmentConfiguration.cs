using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class DepartmentConfiguration : IEntityTypeConfiguration<Department>
{
    private static readonly DateTimeOffset SeedDate = new(2024, 1, 1, 0, 0, 0, TimeSpan.Zero);

    public void Configure(EntityTypeBuilder<Department> builder)
    {
        builder.ToTable("departments");
        builder.HasKey(d => d.Id);
        builder.Property(d => d.Id).HasColumnName("id");
        builder.Property(d => d.Name).HasColumnName("name").HasMaxLength(100).IsRequired();
        builder.HasIndex(d => d.Name).IsUnique();
        builder.Property(d => d.CreatedAt).HasColumnName("created_at");

        builder.HasData(
            new { Id = new Guid("d0000000-0000-0000-0000-000000000001"), Name = "IT",               CreatedAt = SeedDate },
            new { Id = new Guid("d0000000-0000-0000-0000-000000000002"), Name = "Engineering",      CreatedAt = SeedDate },
            new { Id = new Guid("d0000000-0000-0000-0000-000000000003"), Name = "Human Resources",  CreatedAt = SeedDate },
            new { Id = new Guid("d0000000-0000-0000-0000-000000000004"), Name = "Finance",          CreatedAt = SeedDate },
            new { Id = new Guid("d0000000-0000-0000-0000-000000000005"), Name = "Marketing",        CreatedAt = SeedDate },
            new { Id = new Guid("d0000000-0000-0000-0000-000000000006"), Name = "Operations",       CreatedAt = SeedDate },
            new { Id = new Guid("d0000000-0000-0000-0000-000000000007"), Name = "Sales",            CreatedAt = SeedDate },
            new { Id = new Guid("d0000000-0000-0000-0000-000000000008"), Name = "Customer Support", CreatedAt = SeedDate },
            new { Id = new Guid("d0000000-0000-0000-0000-000000000009"), Name = "Management",       CreatedAt = SeedDate }
        );
    }
}

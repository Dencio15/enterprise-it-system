using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class PositionConfiguration : IEntityTypeConfiguration<Position>
{
    private static readonly DateTimeOffset SeedDate = new(2024, 1, 1, 0, 0, 0, TimeSpan.Zero);

    public void Configure(EntityTypeBuilder<Position> builder)
    {
        builder.ToTable("positions");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Id).HasColumnName("id");
        builder.Property(p => p.Name).HasColumnName("name").HasMaxLength(100).IsRequired();
        builder.HasIndex(p => p.Name).IsUnique();
        builder.Property(p => p.CreatedAt).HasColumnName("created_at");

        builder.HasData(
            new { Id = new Guid("e0000000-0000-0000-0000-000000000001"), Name = "Software Engineer",        CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000002"), Name = "Senior Software Engineer", CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000003"), Name = "IT Support Specialist",    CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000004"), Name = "Network Engineer",         CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000005"), Name = "Systems Administrator",    CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000006"), Name = "Database Administrator",   CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000007"), Name = "Security Analyst",         CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000008"), Name = "DevOps Engineer",          CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000009"), Name = "Project Manager",          CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000010"), Name = "UI/UX Designer",           CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000011"), Name = "IT Manager",               CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000012"), Name = "HR Manager",               CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000013"), Name = "Accountant",               CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000014"), Name = "Marketing Specialist",     CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000015"), Name = "Sales Representative",     CreatedAt = SeedDate },
            new { Id = new Guid("e0000000-0000-0000-0000-000000000016"), Name = "Other",                    CreatedAt = SeedDate }
        );
    }
}

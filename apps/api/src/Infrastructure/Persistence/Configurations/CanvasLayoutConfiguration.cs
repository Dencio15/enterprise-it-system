using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class CanvasLayoutConfiguration : IEntityTypeConfiguration<CanvasLayout>
{
    public void Configure(EntityTypeBuilder<CanvasLayout> builder)
    {
        builder.HasKey(c => c.Id);
        builder.Property(c => c.UpdatedAt).IsConcurrencyToken();
        builder.Property(c => c.Department).HasMaxLength(100).IsRequired();
        builder.Property(c => c.LayoutJson).HasColumnType("jsonb").IsRequired();

        builder.HasIndex(c => new { c.Department, c.Floor }).IsUnique();
    }
}

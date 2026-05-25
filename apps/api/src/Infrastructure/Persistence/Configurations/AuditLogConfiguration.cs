using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class AuditLogConfiguration : IEntityTypeConfiguration<AuditLog>
{
    public void Configure(EntityTypeBuilder<AuditLog> builder)
    {
        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).UseIdentityColumn();
        builder.Property(a => a.Action).HasMaxLength(255).IsRequired();
        builder.Property(a => a.EntityType).HasMaxLength(100);
        builder.Property(a => a.Details).HasColumnType("jsonb");

        builder.HasIndex(a => a.PerformedAt);
        builder.HasIndex(a => new { a.EntityType, a.EntityId });

        builder.ToTable(tb => tb.HasComment("Immutable — never UPDATE or DELETE rows from this table"));
    }
}

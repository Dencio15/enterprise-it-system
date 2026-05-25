using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class MachineMetric1mConfiguration : IEntityTypeConfiguration<MachineMetric1m>
{
    public void Configure(EntityTypeBuilder<MachineMetric1m> builder)
    {
        builder.HasKey(m => m.Id);
        builder.Property(m => m.Id).UseIdentityColumn();

        builder.HasOne(m => m.Machine)
            .WithMany()
            .HasForeignKey(m => m.MachineId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(m => new { m.MachineId, m.BucketAt }).IsUnique();
        builder.HasIndex(m => m.BucketAt);
    }
}

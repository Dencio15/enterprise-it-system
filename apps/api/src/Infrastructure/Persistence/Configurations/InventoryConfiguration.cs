using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class InventoryConfiguration : IEntityTypeConfiguration<Inventory>
{
    public void Configure(EntityTypeBuilder<Inventory> builder)
    {
        builder.HasKey(i => i.Id);
        builder.Property(i => i.Name).HasMaxLength(255).IsRequired();
        builder.Property(i => i.Type).HasMaxLength(100);
        builder.Property(i => i.SerialNumber).HasMaxLength(255);

        builder.HasOne(i => i.AssignedMachine)
            .WithMany()
            .HasForeignKey(i => i.AssignedMachineId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(i => i.AssignedMachineId);
    }
}

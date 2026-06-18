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
        builder.Property(i => i.Status).HasMaxLength(50);
        builder.Property(i => i.Condition).HasMaxLength(50);
        builder.Property(i => i.Vendor).HasMaxLength(255);
        builder.Property(i => i.PurchasePrice).HasColumnType("decimal(18,2)");
        builder.Property(i => i.Notes).HasMaxLength(2000);

        builder.HasOne(i => i.AssignedMachine)
            .WithMany()
            .HasForeignKey(i => i.AssignedMachineId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(i => i.AssignedEmployee)
            .WithMany()
            .HasForeignKey(i => i.AssignedEmployeeId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(i => i.AssignedMachineId);
        builder.HasIndex(i => i.AssignedEmployeeId);
    }
}

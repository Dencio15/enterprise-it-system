using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class MachineConfiguration : IEntityTypeConfiguration<Machine>
{
    public void Configure(EntityTypeBuilder<Machine> builder)
    {
        builder.HasKey(m => m.Id);
        builder.Property(m => m.Hostname).HasMaxLength(255).IsRequired();
        builder.Property(m => m.MacAddress).HasMaxLength(17).IsRequired();
        builder.Property(m => m.MachineToken).HasMaxLength(500).IsRequired();
        builder.Property(m => m.Os).HasMaxLength(255);
        builder.Property(m => m.Cpu).HasMaxLength(255);
        builder.Property(m => m.IpAddress).HasMaxLength(45);

        builder.Property(m => m.Status)
            .HasConversion<string>()
            .HasMaxLength(20)
            .HasDefaultValue(MachineStatus.Offline)
            .HasSentinel(MachineStatus.Pending);

        builder.Property(m => m.ContainerType)
            .HasConversion<string>()
            .HasMaxLength(10)
            .HasDefaultValue(ContainerType.OneToOne);

        builder.Property(m => m.Notes).HasMaxLength(2000);
        builder.Property(m => m.Tags).HasColumnType("text[]");

        builder.HasIndex(m => m.MacAddress).IsUnique();

        builder.HasOne(m => m.AssignedEmployee)
            .WithMany()
            .HasForeignKey(m => m.AssignedEmployeeId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

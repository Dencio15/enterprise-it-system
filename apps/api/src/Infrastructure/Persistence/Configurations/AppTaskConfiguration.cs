using EnterpriseIT.Domain.Entities;
using EnterpriseIT.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class AppTaskConfiguration : IEntityTypeConfiguration<AppTask>
{
    public void Configure(EntityTypeBuilder<AppTask> builder)
    {
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Action).HasMaxLength(100).IsRequired();

        builder.Property(t => t.Status)
            .IsConcurrencyToken()
            .HasConversion<string>()
            .HasMaxLength(20)
            .HasDefaultValue(Domain.Enums.TaskStatus.Pending);

        builder.HasOne(t => t.Machine)
            .WithMany()
            .HasForeignKey(t => t.MachineId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(t => t.CreatedBy)
            .WithMany()
            .HasForeignKey(t => t.CreatedById)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(t => t.Status);
        builder.HasIndex(t => t.MachineId);
    }
}

using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class TicketConfiguration : IEntityTypeConfiguration<Ticket>
{
    public void Configure(EntityTypeBuilder<Ticket> builder)
    {
        builder.ToTable("Tickets");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Number).UseIdentityAlwaysColumn();
        builder.HasIndex(t => t.Number).IsUnique();
        builder.Property(t => t.Title).HasMaxLength(150).IsRequired();
        builder.Property(t => t.Details).HasMaxLength(2000);
        builder.Property(t => t.Category).HasMaxLength(30).IsRequired();
        builder.Property(t => t.Resolution).HasMaxLength(1000);
        // Two people taking the same ticket: the second one is told it changed
        builder.Property(t => t.Status).IsConcurrencyToken().HasConversion<string>().HasMaxLength(20);

        builder.HasOne(t => t.CreatedBy).WithMany().HasForeignKey(t => t.CreatedById).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(t => t.AssignedTo).WithMany().HasForeignKey(t => t.AssignedToId).OnDelete(DeleteBehavior.SetNull);
        builder.HasOne(t => t.Machine).WithMany().HasForeignKey(t => t.MachineId).OnDelete(DeleteBehavior.SetNull);
        builder.HasIndex(t => t.Status);
    }
}

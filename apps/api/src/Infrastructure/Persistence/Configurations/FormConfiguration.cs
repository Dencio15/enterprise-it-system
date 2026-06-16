using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class FormConfiguration : IEntityTypeConfiguration<Form>
{
    public void Configure(EntityTypeBuilder<Form> builder)
    {
        builder.HasKey(f => f.Id);
        builder.Property(f => f.Type).HasMaxLength(50).IsRequired();
        builder.Property(f => f.Title).HasMaxLength(255).IsRequired();
        builder.Property(f => f.Status).HasMaxLength(20).IsRequired();
        builder.Property(f => f.Payload).HasColumnType("jsonb").IsRequired();
        builder.Property(f => f.ApprovalNote).HasColumnType("text");
        builder.Property(f => f.ApprovedByName).HasMaxLength(255);

        builder.HasOne(f => f.Employee)
            .WithMany()
            .HasForeignKey(f => f.EmployeeId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(f => f.Status);
        builder.HasIndex(f => f.CreatedBy);

        builder.ToTable("forms");
    }
}

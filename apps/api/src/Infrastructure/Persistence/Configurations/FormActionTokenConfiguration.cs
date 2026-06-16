using EnterpriseIT.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EnterpriseIT.Infrastructure.Persistence.Configurations;

public class FormActionTokenConfiguration : IEntityTypeConfiguration<FormActionToken>
{
    public void Configure(EntityTypeBuilder<FormActionToken> builder)
    {
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Token).HasMaxLength(64).IsRequired();
        builder.Property(t => t.Action).HasMaxLength(10).IsRequired();
        builder.HasIndex(t => t.Token).IsUnique();

        builder.HasOne(t => t.Form)
            .WithMany()
            .HasForeignKey(t => t.FormId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.ToTable("form_action_tokens");
    }
}

using Kijk.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kijk.Infrastructure.Persistence.Configs;

/// <summary>EF Core mapping of <see cref="Residence" />.</summary>
public class ResidenceConfig : IEntityTypeConfiguration<Residence>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<Residence> builder)
    {
        builder.ToTable(table => table.HasCheckConstraint("ck_residences_period", "end_date >= start_date"));
        builder.HasKey(x => x.Id);
        // Lets consumptions reference the residence together with its space, so the database rejects foreign spaces.
        builder.HasAlternateKey(x => new { x.Id, x.SpaceId });
        builder.Property(x => x.Name).HasMaxLength(Residence.NameMaximumLength);

        builder.Property(m => m.CreatedAt)
            .IsRequired()
            .HasDefaultValueSql("now()")
            .ValueGeneratedOnAdd();

        builder.Property(m => m.UpdatedAt)
            .ValueGeneratedOnUpdate();

        builder.HasOne(x => x.Space)
            .WithMany()
            .HasForeignKey(x => x.SpaceId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
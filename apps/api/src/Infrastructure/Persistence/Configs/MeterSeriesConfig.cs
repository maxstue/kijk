using Kijk.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kijk.Infrastructure.Persistence.Configs;

/// <summary>
/// EF Core mapping of <see cref="MeterSeries" />. A trigger in the migration also rejects resources of other spaces; a
/// foreign key cannot express that global system resources are allowed.
/// </summary>
public class MeterSeriesConfig : IEntityTypeConfiguration<MeterSeries>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<MeterSeries> builder)
    {
        builder.ToTable("meter_series");
        builder.HasKey(x => x.Id);
        // Lets consumptions reference the series together with its space and resource, so they can never differ.
        builder.HasAlternateKey(x => new { x.Id, x.SpaceId, x.ResourceId });
        builder.HasIndex(x => new { x.SpaceId, x.ResourceId })
            .IsUnique()
            .HasFilter("is_default");
        builder.Property(x => x.Name).HasMaxLength(MeterSeries.NameMaximumLength);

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

        builder.HasOne(x => x.Resource)
            .WithMany()
            .HasForeignKey(x => x.ResourceId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Residence)
            .WithMany()
            .HasForeignKey(x => new { x.ResidenceId, x.SpaceId })
            .HasPrincipalKey(x => new { x.Id, x.SpaceId })
            .OnDelete(DeleteBehavior.Restrict);
    }
}
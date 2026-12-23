using Kijk.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kijk.Infrastructure.Persistence.Configs;

/// <summary>
/// EF Core mapping of <see cref="Meter" />.
/// </summary>
public class MeterConfig : IEntityTypeConfiguration<Meter>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<Meter> builder)
    {
        builder.ToTable("meters");
        builder.HasKey(x => x.Id);
        // Lets consumptions reference the meter together with its space and resource, so they can never differ.
        builder.HasAlternateKey(x => new { x.Id, x.SpaceId, x.ResourceId });
        // Also allows only one meter without name and room, so parallel first entries share it.
        builder.HasIndex(x => new { x.SpaceId, x.ResourceId, x.Room, x.Name })
            .IsUnique()
            .AreNullsDistinct(false);
        builder.Property(x => x.Name).HasMaxLength(Meter.NameMaximumLength).UseCollation(AppDbContext.CaseInsensitiveCollation);
        builder.Property(x => x.Room).HasMaxLength(Meter.RoomMaximumLength).UseCollation(AppDbContext.CaseInsensitiveCollation);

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

        // Deleting an unused resource removes its meters; consumptions keep both from being deleted.
        builder.HasOne(x => x.Resource)
            .WithMany()
            .HasForeignKey(x => x.ResourceId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
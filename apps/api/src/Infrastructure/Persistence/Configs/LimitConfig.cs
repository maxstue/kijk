using Kijk.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kijk.Infrastructure.Persistence.Configs;

/// <summary>EF Core mapping of <see cref="Limit" />.</summary>
public class LimitConfig : IEntityTypeConfiguration<Limit>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<Limit> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => x.Name);
        // A limit without a room covers the whole resource; there is only one of those per period as well.
        builder.HasIndex(x => new { x.SpaceId, x.ResourceId, x.Period, x.Room })
            .IsUnique()
            .AreNullsDistinct(false);
        builder.Property(x => x.Name).HasMaxLength(100);
        builder.Property(x => x.Description).HasMaxLength(250);
        builder.Property(x => x.Room).HasMaxLength(Meter.RoomMaximumLength).UseCollation(AppDbContext.CaseInsensitiveCollation);

        builder.Property(m => m.CreatedAt)
            .IsRequired()
            .HasDefaultValueSql("now()")
            .ValueGeneratedOnAdd();

        builder.Property(m => m.UpdatedAt)
            .ValueGeneratedOnUpdate();

        builder.HasOne(x => x.Resource)
            .WithMany()
            .HasForeignKey(x => x.ResourceId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.CreatedBy)
            .WithMany()
            .HasForeignKey(x => x.CreatedById)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
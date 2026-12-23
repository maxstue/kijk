using Kijk.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kijk.Infrastructure.Persistence.Configs;

/// <summary>EF Core mapping of <see cref="ResourceCost" />.</summary>
public class ResourceCostConfig : IEntityTypeConfiguration<ResourceCost>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<ResourceCost> builder)
    {
        builder.HasKey(x => x.Id);
        // Rejects the same bill when it is sent twice at the same time; the handlers check for other overlaps.
        builder.HasIndex(x => new { x.SpaceId, x.ResourceId, x.Start }).IsUnique();
        builder.Property(x => x.Amount).HasPrecision(18, 2);
        builder.Property(x => x.Note).HasMaxLength(ResourceCost.NoteMaximumLength);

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
    }
}
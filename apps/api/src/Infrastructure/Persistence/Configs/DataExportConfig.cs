using Kijk.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kijk.Infrastructure.Persistence.Configs;

/// <summary>EF Core mapping of <see cref="DataExport" />.</summary>
public class DataExportConfig : IEntityTypeConfiguration<DataExport>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<DataExport> builder)
    {
        builder.HasKey(x => x.Id);
        // At most one open export (Pending or Running) per user, also when two requests arrive at the same time.
        builder.HasIndex(x => x.UserId)
            .IsUnique()
            .HasFilter("status IN (0, 1)")
            .HasDatabaseName("ix_data_exports_user_id_open");
        builder.HasIndex(x => new { x.UserId, x.CreatedAt });
        builder.HasIndex(x => x.ExpiresAt);

        builder.Property(x => x.Version).IsRowVersion();

        builder.Property(m => m.CreatedAt)
            .IsRequired()
            .HasDefaultValueSql("now()")
            .ValueGeneratedOnAdd();

        builder.Property(m => m.UpdatedAt)
            .ValueGeneratedOnUpdate();

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
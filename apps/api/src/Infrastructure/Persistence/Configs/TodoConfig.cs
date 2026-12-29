using Kijk.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kijk.Infrastructure.Persistence.Configs;

/// <summary>EF Core mapping of <see cref="Todo" />.</summary>
public class TodoConfig : IEntityTypeConfiguration<Todo>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<Todo> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.SpaceId, x.DueOn });
        builder.Property(x => x.Name).HasMaxLength(Todo.NameMaxLength);
        builder.Ignore(x => x.Schedule);

        builder.Property(m => m.CreatedAt)
            .IsRequired()
            .HasDefaultValueSql("now()")
            .ValueGeneratedOnAdd();

        builder.Property(m => m.UpdatedAt)
            .ValueGeneratedOnUpdate();

        builder.HasOne<Space>()
            .WithMany()
            .HasForeignKey(x => x.SpaceId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(x => x.NextUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
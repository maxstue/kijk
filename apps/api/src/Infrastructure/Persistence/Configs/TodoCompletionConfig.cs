using Kijk.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kijk.Infrastructure.Persistence.Configs;

/// <summary>EF Core mapping of <see cref="TodoCompletion" />.</summary>
public class TodoCompletionConfig : IEntityTypeConfiguration<TodoCompletion>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<TodoCompletion> builder)
    {
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.TodoId, x.CompletedOn });

        builder.Property(m => m.CreatedAt)
            .IsRequired()
            .HasDefaultValueSql("now()")
            .ValueGeneratedOnAdd();

        builder.Property(m => m.UpdatedAt)
            .ValueGeneratedOnUpdate();

        builder.HasOne(x => x.Todo)
            .WithMany(x => x.Completions)
            .HasForeignKey(x => x.TodoId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.CompletedBy)
            .WithMany()
            .HasForeignKey(x => x.CompletedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(x => x.AssigneeId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
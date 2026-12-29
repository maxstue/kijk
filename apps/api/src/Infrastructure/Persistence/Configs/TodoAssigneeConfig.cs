using Kijk.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Kijk.Infrastructure.Persistence.Configs;

/// <summary>EF Core mapping of <see cref="TodoAssignee" />.</summary>
public class TodoAssigneeConfig : IEntityTypeConfiguration<TodoAssignee>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<TodoAssignee> builder)
    {
        builder.ToTable("todo_assignees");
        builder.HasKey(x => new { x.TodoId, x.UserId });

        builder.HasOne<Todo>()
            .WithMany(x => x.Assignees)
            .HasForeignKey(x => x.TodoId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
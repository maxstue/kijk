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
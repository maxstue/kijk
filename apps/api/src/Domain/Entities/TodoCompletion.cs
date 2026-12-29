namespace Kijk.Domain.Entities;

/// <summary>A date of a todo that is done or was skipped. Its people are cleared when they leave the space.</summary>
public sealed class TodoCompletion : BaseEntity
{
    /// <summary>Gets the id of <see cref="Todo" />.</summary>
    public Guid TodoId { get; init; }

    /// <summary>Gets the todo.</summary>
    public Todo Todo { get; init; } = null!;

    /// <summary>Gets the planned day.</summary>
    public DateOnly DueOn { get; init; }

    /// <summary>Gets the day on which it was done or skipped.</summary>
    public DateOnly CompletedOn { get; init; }

    /// <summary>Gets the id of <see cref="CompletedBy" />.</summary>
    public Guid? CompletedById { get; init; }

    /// <summary>Gets the member who did or skipped it.</summary>
    public User? CompletedBy { get; init; }

    /// <summary>Gets the id of the member whose turn it was.</summary>
    public Guid? AssigneeId { get; init; }

    /// <summary>Gets whether the date was skipped instead of done.</summary>
    public bool IsSkipped { get; init; }
}
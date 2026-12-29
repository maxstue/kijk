namespace Kijk.Domain.Entities;

/// <summary>A member who does a todo, alone or in turns with others.</summary>
public sealed class TodoAssignee
{
    /// <summary>Gets the id of the todo.</summary>
    public Guid TodoId { get; init; }

    /// <summary>Gets the id of <see cref="User" />.</summary>
    public Guid UserId { get; init; }

    /// <summary>Gets the member.</summary>
    public User User { get; init; } = null!;

    /// <summary>Gets the place in the order of the turns, starting at zero.</summary>
    public int Position { get; internal set; }
}
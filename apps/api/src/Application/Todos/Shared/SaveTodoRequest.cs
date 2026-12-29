using Kijk.Domain.Entities;

namespace Kijk.Application.Todos.Shared;

/// <summary>Request for creating or changing a todo.</summary>
/// <param name="Name">What is to be done.</param>
/// <param name="DueOn">The next date.</param>
/// <param name="Repeat">The repetition, or <see langword="null" /> for a single date.</param>
/// <param name="AssigneeIds">The members who take turns, in their order; empty when anyone can do it.</param>
public sealed record SaveTodoRequest(string Name, DateOnly DueOn, TodoRepeat? Repeat, IReadOnlyList<Guid> AssigneeIds)
{
    internal TodoSettings ToSettings() => new(Name.Trim(), DueOn, Repeat?.Interval, Repeat?.Unit, AssigneeIds);
}
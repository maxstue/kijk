using Kijk.Application.Todos.Shared;

namespace Kijk.Application.Todos.Create;

/// <summary>Request for creating a todo.</summary>
/// <param name="Name">What is to be done.</param>
/// <param name="DueOn">The next date.</param>
/// <param name="Repeat">The repetition, or <see langword="null" /> for a single date.</param>
/// <param name="AssigneeIds">The members who take turns, in their order; empty when anyone can do it.</param>
/// <param name="Today">The user's current day.</param>
public sealed record CreateTodoRequest(string Name, DateOnly DueOn, TodoRepeat? Repeat, IReadOnlyList<Guid> AssigneeIds, DateOnly Today) : ITodoRequest;
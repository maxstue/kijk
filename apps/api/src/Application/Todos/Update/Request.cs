using Kijk.Application.Todos.Shared;

namespace Kijk.Application.Todos.Update;

/// <summary>Request for changing a todo.</summary>
/// <param name="Name">What is to be done.</param>
/// <param name="CurrentDueOn">The next date that the user saw, so that nobody opens a date again that someone else has done meanwhile.</param>
/// <param name="DueOn">The next date.</param>
/// <param name="Repeat">The repetition, or <see langword="null" /> for a single date.</param>
/// <param name="AssigneeIds">The members who take turns, in their order; empty when anyone can do it.</param>
public sealed record UpdateTodoRequest(string Name, DateOnly CurrentDueOn, DateOnly DueOn, TodoRepeat? Repeat, IReadOnlyList<Guid> AssigneeIds);
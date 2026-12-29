namespace Kijk.Application.Todos.Complete;

/// <summary>Request for completing or skipping the next date of a todo.</summary>
/// <param name="DueOn">The date that is done, so that two members do not complete two dates at once.</param>
/// <param name="Today">The user's current day.</param>
/// <param name="Skip">Whether the date is left out instead of done; only for repeating todos.</param>
public sealed record CompleteTodoRequest(DateOnly DueOn, DateOnly Today, bool Skip = false);
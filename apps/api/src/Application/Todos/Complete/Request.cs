namespace Kijk.Application.Todos.Complete;

/// <summary>Request for completing the next date of a todo.</summary>
/// <param name="DueOn">The date that is done, so that two members do not complete two dates at once.</param>
/// <param name="Today">The user's current day.</param>
public sealed record CompleteTodoRequest(DateOnly DueOn, DateOnly Today);
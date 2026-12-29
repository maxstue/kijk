namespace Kijk.Application.Todos.Skip;

/// <summary>Request for leaving out the next date of a repeating todo.</summary>
/// <param name="DueOn">The date that is skipped, so that two members do not skip two dates at once.</param>
/// <param name="Today">The user's current day.</param>
public sealed record SkipTodoRequest(DateOnly DueOn, DateOnly Today);
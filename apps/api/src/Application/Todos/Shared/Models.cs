using Kijk.Shared;

namespace Kijk.Application.Todos.Shared;

/// <summary>How often a todo repeats, for example every two weeks.</summary>
/// <param name="Interval">The number of units between two dates.</param>
/// <param name="Unit">The unit of the interval.</param>
public sealed record TodoRepeat(int Interval, TodoRepeatUnit Unit);

/// <summary>A member who does a todo.</summary>
/// <param name="Id">The user id.</param>
/// <param name="Name">The display name.</param>
/// <param name="Image">The profile image URL.</param>
public sealed record TodoPersonResponse(Guid Id, string Name, string? Image);

/// <summary>A household todo with its next date.</summary>
/// <param name="Id">The todo id.</param>
/// <param name="Name">What is to be done.</param>
/// <param name="DueOn">The next date, or <see langword="null" /> once a todo without repetition is done.</param>
/// <param name="IsOverdue">Whether the day of the next date has passed.</param>
/// <param name="Repeat">The repetition, or <see langword="null" /> for a single date.</param>
/// <param name="Assignees">The members who take turns, in their order; empty when anyone can do it.</param>
/// <param name="NextPerson">The member whose turn it is, or <see langword="null" /> when anyone can do it.</param>
public sealed record TodoResponse(
    Guid Id,
    string Name,
    DateOnly? DueOn,
    bool IsOverdue,
    TodoRepeat? Repeat,
    IReadOnlyList<TodoPersonResponse> Assignees,
    TodoPersonResponse? NextPerson);

/// <summary>A todo on a day of the plan.</summary>
/// <param name="TodoId">The todo id.</param>
/// <param name="Name">What is to be done.</param>
/// <param name="Day">The day under which it is shown: overdue todos are shown today, done ones when they were done.</param>
/// <param name="DueOn">The planned day.</param>
/// <param name="Status">The state on that day.</param>
/// <param name="Person">Whose turn it is or who did it; <see langword="null" /> when anyone can do it or the person has left.</param>
/// <param name="IsRepeating">Whether the todo repeats, so that its open date can be skipped.</param>
/// <param name="CompletionId">The completion of a done todo.</param>
/// <param name="CanReopen">Whether the completion can be undone, which only the latest one of a todo can.</param>
public sealed record TodoOccurrenceResponse(
    Guid TodoId,
    string Name,
    DateOnly Day,
    DateOnly DueOn,
    TodoStatus Status,
    TodoPersonResponse? Person,
    bool IsRepeating,
    Guid? CompletionId,
    bool CanReopen);

/// <summary>A todo that is due today or overdue.</summary>
/// <param name="Id">The todo id.</param>
/// <param name="Name">What is to be done.</param>
/// <param name="PersonName">Whose turn it is, or <see langword="null" /> when anyone can do it.</param>
/// <param name="IsMine">Whether it is the current user's turn.</param>
public sealed record DueTodoResponse(Guid Id, string Name, string? PersonName, bool IsMine);

/// <summary>A date of a todo that has just been done or skipped.</summary>
/// <param name="Id">The completion id, with which it can be undone.</param>
/// <param name="NextDueOn">The next date, or <see langword="null" /> without repetition.</param>
public sealed record TodoCompletionResponse(Guid Id, DateOnly? NextDueOn);
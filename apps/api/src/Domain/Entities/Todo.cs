using Kijk.Domain.Services;
using Kijk.Shared;

namespace Kijk.Domain.Entities;

/// <summary>
/// A household task of a space, once or repeating. Only its next date is open: missed dates do not pile up.
/// </summary>
public sealed class Todo : BaseEntity
{
    /// <summary>The maximum length of <see cref="Name" />.</summary>
    public const int NameMaxLength = 100;

    /// <summary>The largest number of units between two dates.</summary>
    public const int MaxRepeatInterval = 99;

    /// <summary>The first day on which a todo can be planned.</summary>
    public static readonly DateOnly EarliestDate = new(2000, 1, 1);

    /// <summary>The last day on which a todo can be planned.</summary>
    public static readonly DateOnly LatestDate = new(2100, 12, 31);

    /// <summary>Gets the id of the space.</summary>
    public Guid SpaceId { get; init; }

    /// <summary>Gets what is to be done.</summary>
    public string Name { get; private set; } = string.Empty;

    /// <summary>Gets the date from which the repetitions are counted.</summary>
    public DateOnly StartsOn { get; private set; }

    /// <summary>Gets the next date, or <see langword="null" /> once a todo without repetition is done.</summary>
    public DateOnly? DueOn { get; private set; }

    /// <summary>Gets the number of units between two dates, or <see langword="null" /> without repetition.</summary>
    public int? RepeatInterval { get; private set; }

    /// <summary>Gets the unit of <see cref="RepeatInterval" />.</summary>
    public TodoRepeatUnit? RepeatUnit { get; private set; }

    /// <summary>Gets the id of the member whose turn it is, or <see langword="null" /> when anyone can do it.</summary>
    public Guid? NextUserId { get; private set; }

    private readonly List<TodoAssignee> _assignees = [];
    /// <summary>Gets the members who take turns; with one the todo is always theirs, without any anyone can do it.</summary>
    public IReadOnlyCollection<TodoAssignee> Assignees => _assignees;

    /// <summary>Gets the dates that are done or skipped.</summary>
    public ICollection<TodoCompletion> Completions { get; init; } = new List<TodoCompletion>();

    /// <summary>Gets the schedule, or <see langword="null" /> without repetition.</summary>
    public TodoSchedule? Schedule =>
        RepeatInterval is { } interval && RepeatUnit is { } unit ? new TodoSchedule(StartsOn, interval, unit) : null;

    /// <summary>Creates a todo. The first of the members starts.</summary>
    /// <param name="spaceId">The space.</param>
    /// <param name="settings">The settings.</param>
    /// <returns>The new todo.</returns>
    public static Todo Create(Guid spaceId, TodoSettings settings)
    {
        var todo = new Todo { SpaceId = spaceId };
        todo.Update(settings);
        return todo;
    }

    /// <summary>
    /// Changes the todo. The repetitions are only counted anew when the date or the repetition changes, and whoever's
    /// turn it is keeps it. If they are no longer assigned, the next one who still is has it.
    /// </summary>
    /// <param name="settings">The new settings.</param>
    public void Update(TodoSettings settings)
    {
        Name = settings.Name;
        if (DueOn != settings.DueOn || RepeatInterval != settings.RepeatInterval || RepeatUnit != settings.RepeatUnit)
        {
            StartsOn = settings.DueOn;
            DueOn = settings.DueOn;
            RepeatInterval = settings.RepeatInterval;
            RepeatUnit = settings.RepeatUnit;
        }

        var next = Enumerable.Range(0, _assignees.Count).Select(GetTurn).FirstOrDefault(id => settings.AssigneeIds.Contains(id!.Value));
        _assignees.RemoveAll(item => !settings.AssigneeIds.Contains(item.UserId));
        for (var position = 0; position < settings.AssigneeIds.Count; position++)
        {
            var userId = settings.AssigneeIds[position];
            if (_assignees.Find(item => item.UserId == userId) is { } assignee)
            {
                assignee.Position = position;
            }
            else
            {
                _assignees.Add(new TodoAssignee { UserId = userId, Position = position });
            }
        }

        SetTurn(next);
    }

    /// <summary>Marks the open date as done. The next one is after both the planned day and today.</summary>
    /// <param name="userId">The member who did it.</param>
    /// <param name="today">The day on which it was done.</param>
    /// <returns>The completion.</returns>
    public TodoCompletion Complete(Guid userId, DateOnly today)
    {
        var completion = Close(userId, today, isSkipped: false);
        NextUserId = GetTurn(1);
        return completion;
    }

    /// <summary>Leaves out the open date. It stays the same member's turn.</summary>
    /// <param name="userId">The member who skipped it.</param>
    /// <param name="today">The day on which it was skipped.</param>
    /// <returns>The completion that records the skipped date.</returns>
    /// <exception cref="InvalidOperationException">The todo does not repeat.</exception>
    public TodoCompletion Skip(Guid userId, DateOnly today) =>
        Schedule is null ? throw new InvalidOperationException("A todo without repetition cannot be skipped") : Close(userId, today, isSkipped: true);

    /// <summary>
    /// Opens the date of the latest completion again. Whoever's turn it was has it again, unless they are no longer
    /// assigned.
    /// </summary>
    /// <param name="completion">The latest completion of this todo; the caller deletes it.</param>
    public void Reopen(TodoCompletion completion)
    {
        DueOn = completion.DueOn;
        if (_assignees.Exists(item => item.UserId == completion.AssigneeId))
        {
            NextUserId = completion.AssigneeId;
        }
    }

    /// <summary>Takes a member out of the turns. If it was theirs, the next member has it.</summary>
    /// <param name="userId">The member.</param>
    public void RemoveAssignee(Guid userId)
    {
        var next = NextUserId == userId ? GetTurn(1) : NextUserId;
        _assignees.RemoveAll(item => item.UserId == userId);
        SetTurn(next);
    }

    /// <summary>Gets whose turn it is on a later date.</summary>
    /// <param name="offset">The number of dates after the open one.</param>
    /// <returns>The member's id, or <see langword="null" /> when anyone can do it.</returns>
    public Guid? GetTurn(int offset)
    {
        if (_assignees.Count == 0)
        {
            return null;
        }

        var ordered = _assignees.OrderBy(item => item.Position).ToList();
        var current = ordered.FindIndex(item => item.UserId == NextUserId);
        return ordered[(Math.Max(current, 0) + offset) % ordered.Count].UserId;
    }

    private TodoCompletion Close(Guid userId, DateOnly today, bool isSkipped)
    {
        var dueOn = DueOn ?? throw new InvalidOperationException("The todo has no open date");
        var completion = new TodoCompletion
        {
            TodoId = Id,
            DueOn = dueOn,
            CompletedOn = today,
            CompletedById = userId,
            AssigneeId = NextUserId,
            IsSkipped = isSkipped
        };
        var passed = dueOn > today ? dueOn : today;
        DueOn = Schedule is { } schedule ? schedule.DateAt(schedule.IndexAfter(passed)) : null;
        return completion;
    }

    /// <summary>Gives a member the turn, or the first one when that member is not assigned.</summary>
    private void SetTurn(Guid? userId)
    {
        NextUserId = userId;
        NextUserId = GetTurn(0);
    }
}

/// <summary>The editable settings of a <see cref="Todo" />.</summary>
/// <param name="Name">What is to be done.</param>
/// <param name="DueOn">The next date.</param>
/// <param name="RepeatInterval">The number of units between two dates, or <see langword="null" /> without repetition.</param>
/// <param name="RepeatUnit">The unit of the interval; set together with it.</param>
/// <param name="AssigneeIds">The members who take turns, in their order.</param>
public sealed record TodoSettings(string Name, DateOnly DueOn, int? RepeatInterval, TodoRepeatUnit? RepeatUnit, IReadOnlyList<Guid> AssigneeIds);
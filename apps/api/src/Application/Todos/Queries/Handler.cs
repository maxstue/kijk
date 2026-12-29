using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Todos.Queries;

/// <summary>Reads the todos of the active space.</summary>
public sealed class QueriesHandler(IAppDbContext dbContext, CurrentUser currentUser, TodoStore store, TimeProvider timeProvider)
{
    /// <summary>The longest range of the plan: six weeks, as in a month's calendar.</summary>
    private const int MaxPlanDays = 42;

    /// <summary>Gets all todos that still have a date, the next ones first.</summary>
    /// <param name="today">The user's current day.</param>
    /// <param name="personId">Only todos to which this member is assigned.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The todos.</returns>
    public async Task<Result<List<TodoResponse>>> ListAsync(DateOnly today, Guid? personId, CancellationToken cancellationToken)
    {
        if (ClientToday.Validate(today, timeProvider) is { } error)
        {
            return error;
        }

        var todos = await GetOpenTodos()
            .Where(item => personId == null || item.Assignees.Any(assignee => assignee.UserId == personId))
            .OrderBy(item => item.DueOn)
            .ThenBy(item => item.Name)
            .ThenBy(item => item.Id)
            .ToListAsync(cancellationToken);
        return todos.ConvertAll(item => item.ToResponse(today));
    }

    /// <summary>Gets a todo.</summary>
    /// <param name="id">The todo id.</param>
    /// <param name="today">The user's current day.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The todo.</returns>
    public async Task<Result<TodoResponse>> DetailsAsync(Guid id, DateOnly today, CancellationToken cancellationToken)
    {
        if (ClientToday.Validate(today, timeProvider) is { } error)
        {
            return error;
        }

        return await store.FindAsync(id, cancellationToken) is { } todo
            ? todo.ToResponse(today)
            : Error.NotFound("Todo could not be found");
    }

    /// <summary>Gets what is planned, open and done on the days of a range.</summary>
    /// <param name="start">The first day.</param>
    /// <param name="end">The last day.</param>
    /// <param name="today">The user's current day.</param>
    /// <param name="personId">Only what is this member's turn or was done by them.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The todos per day.</returns>
    public async Task<Result<List<TodoOccurrenceResponse>>> PlanAsync(
        DateOnly start,
        DateOnly end,
        DateOnly today,
        Guid? personId,
        CancellationToken cancellationToken)
    {
        if (ClientToday.Validate(today, timeProvider) is { } error)
        {
            return error;
        }

        if (end < start || end.DayNumber - start.DayNumber >= MaxPlanDays || start.Year < 2000 || end.Year > 2100)
        {
            return Error.Validation($"The plan covers up to {MaxPlanDays} days");
        }

        var done = await dbContext.TodoCompletions
            .AsNoTracking()
            .Where(item => item.Todo.SpaceId == currentUser.ActiveSpaceId && !item.IsSkipped && item.CompletedOn >= start && item.CompletedOn <= end)
            .Where(item => personId == null || item.CompletedById == personId)
            .Select(item => new
            {
                Completion = item,
                item.Todo.Name,
                item.CompletedBy,
                IsRepeating = item.Todo.RepeatInterval != null,
                IsLatest = !item.Todo.Completions.Any(other => other.CreatedAt > item.CreatedAt)
            })
            .ToListAsync(cancellationToken);
        // Nothing is open before today.
        var todos = end < today ? [] : await GetOpenTodos().Where(item => item.DueOn <= end).ToListAsync(cancellationToken);

        return done
            .Select(item => new TodoOccurrenceResponse(item.Completion.TodoId, item.Name, item.Completion.CompletedOn, item.Completion.DueOn,
                TodoStatus.Done, item.CompletedBy is { } user ? TodoMapping.ToPerson(user) : null, item.IsRepeating, item.Completion.Id, item.IsLatest))
            .Concat(todos
                .SelectMany(item => GetOpenDates(item, end, today))
                .Where(item => item.Day >= start && (personId is null || item.Person?.Id == personId)))
            .OrderBy(item => item.Day)
            .ThenBy(item => item.Status == TodoStatus.Done)
            .ThenBy(item => item.DueOn)
            .ThenBy(item => item.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(item => item.TodoId)
            .ToList();
    }

    private IQueryable<Todo> GetOpenTodos() =>
        dbContext.Todos
            .AsNoTracking()
            .Include(item => item.Assignees)
            .ThenInclude(item => item.User)
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId && item.DueOn != null);

    /// <summary>
    /// The open date and the ones expected after it, up to the end. These follow the same rule as completing the todo
    /// today at the earliest.
    /// </summary>
    private static IEnumerable<TodoOccurrenceResponse> GetOpenDates(Todo todo, DateOnly end, DateOnly today)
    {
        var dueOn = todo.DueOn!.Value;
        var isOverdue = dueOn < today;
        var day = isOverdue ? today : dueOn;
        yield return ToOccurrence(day, dueOn, isOverdue ? TodoStatus.Overdue : TodoStatus.Open, 0);

        if (todo.Schedule is not { } schedule)
        {
            yield break;
        }

        var first = schedule.IndexAfter(day);
        for (var index = first; schedule.DateAt(index) is var date && date <= end; index++)
        {
            yield return ToOccurrence(date, date, TodoStatus.Planned, index - first + 1);
        }

        TodoOccurrenceResponse ToOccurrence(DateOnly shownOn, DateOnly plannedOn, TodoStatus status, int offset) =>
            new(todo.Id, todo.Name, shownOn, plannedOn, status, todo.FindPerson(todo.GetTurn(offset)), todo.Schedule is not null, null, false);
    }
}
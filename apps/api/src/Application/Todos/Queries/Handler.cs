using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Todos.Queries;

/// <summary>Reads the todos of the active space.</summary>
public sealed class QueriesHandler(TodoStore store, TimeProvider timeProvider)
{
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

        var todos = await store.GetOpenTodos()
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
}
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Shared;

namespace Kijk.Application.Todos.Due;

/// <summary>Finds what has to be done today in the active space.</summary>
public sealed class DueHandler(IAppDbContext dbContext, CurrentUser currentUser, TimeProvider timeProvider)
{
    /// <summary>Gets the todos that are due today or overdue, the current user's first.</summary>
    /// <param name="today">The user's current day.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The due todos.</returns>
    public async Task<Result<List<DueTodoResponse>>> HandleAsync(DateOnly today, CancellationToken cancellationToken)
    {
        if (ClientToday.Validate(today, timeProvider) is { } error)
        {
            return error;
        }

        return await dbContext.Todos
            .AsNoTracking()
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId && item.DueOn <= today)
            .OrderBy(item => item.NextUserId != currentUser.Id)
            .ThenBy(item => item.DueOn)
            .ThenBy(item => item.Name)
            .ThenBy(item => item.Id)
            .Select(item => new DueTodoResponse(
                item.Id,
                item.Name,
                item.Assignees.Where(assignee => assignee.UserId == item.NextUserId).Select(assignee => assignee.User.Name).FirstOrDefault(),
                item.NextUserId == currentUser.Id))
            .ToListAsync(cancellationToken);
    }
}
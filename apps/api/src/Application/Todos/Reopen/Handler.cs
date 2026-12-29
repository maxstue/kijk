using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Shared;

namespace Kijk.Application.Todos.Reopen;

/// <summary>Undoes the latest completion of a todo.</summary>
public sealed class ReopenHandler(IAppDbContext dbContext, TodoStore store)
{
    /// <summary>Opens a done or skipped date again.</summary>
    /// <param name="id">The todo id.</param>
    /// <param name="completionId">The completion id.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns><see langword="true" />, or an error when it is not the latest completion.</returns>
    public async Task<Result<bool>> HandleAsync(Guid id, Guid completionId, CancellationToken cancellationToken)
    {
        var started = await store.BeginAsync(cancellationToken);
        if (started.IsError)
        {
            return started.Error;
        }

        await using var transaction = started.Value;
        if (await store.FindAsync(id, cancellationToken) is not { } todo)
        {
            return Error.NotFound("Todo could not be found");
        }

        var latest = await dbContext.TodoCompletions
            .Where(item => item.TodoId == id)
            .OrderByDescending(item => item.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);
        if (latest?.Id != completionId)
        {
            return await dbContext.TodoCompletions.AnyAsync(item => item.Id == completionId && item.TodoId == id, cancellationToken)
                ? Error.Conflict("Only the latest completion can be undone")
                : Error.NotFound("Completion could not be found");
        }

        todo.Reopen(latest);
        dbContext.TodoCompletions.Remove(latest);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }
}
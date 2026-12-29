using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Shared;

namespace Kijk.Application.Todos.Delete;

/// <summary>Deletes todos of the active space.</summary>
public sealed class DeleteHandler(IAppDbContext dbContext, CurrentUser currentUser, TodoStore store)
{
    /// <summary>Deletes a todo with its history.</summary>
    /// <param name="id">The todo id.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns><see langword="true" />, or a not-found error.</returns>
    public async Task<Result<bool>> HandleAsync(Guid id, CancellationToken cancellationToken)
    {
        var started = await store.BeginAsync(cancellationToken);
        if (started.IsError)
        {
            return started.Error;
        }

        await using var transaction = started.Value;
        var deleted = await dbContext.Todos
            .Where(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId)
            .ExecuteDeleteAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        if (deleted == 0)
        {
            return Error.NotFound("Todo could not be found");
        }

        return true;
    }
}
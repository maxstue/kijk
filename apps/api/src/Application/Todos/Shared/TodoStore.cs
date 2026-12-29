using Kijk.Application.Shared.Authorization;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Spaces.Shared;
using Kijk.Domain.Authorization;
using Kijk.Domain.Entities;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore.Storage;

namespace Kijk.Application.Todos.Shared;

/// <summary>Loads and checks what the changes of todos need.</summary>
public sealed class TodoStore(IAppDbContext dbContext, CurrentUser currentUser, MembershipRemover membershipRemover)
{
    /// <summary>
    /// Starts a transaction in which no other change of the space's todos or members runs, so that a todo is not
    /// completed twice and nobody who leaves is assigned. The user's permission is checked again, because it may have
    /// changed while the request waited.
    /// </summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The transaction, which the caller commits, or an error when the user may not change todos anymore.</returns>
    public async Task<Result<IDbContextTransaction>> BeginAsync(CancellationToken cancellationToken)
    {
        var spaceId = currentUser.ActiveSpaceId!.Value;
        var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        await membershipRemover.LockSpaceAsync(spaceId, cancellationToken);
        if (await dbContext.AuthorizeSpaceAsync(currentUser.Id, spaceId, SpacePermissions.Todos.Manage, cancellationToken) is { } error)
        {
            await transaction.DisposeAsync();
            return error;
        }

        return new Result<IDbContextTransaction>(transaction);
    }

    /// <summary>Finds a todo of the active space with its assignees.</summary>
    /// <param name="id">The todo id.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The todo, or <see langword="null" />.</returns>
    public Task<Todo?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        dbContext.Todos
            .Include(item => item.Assignees)
            .ThenInclude(item => item.User)
            .FirstOrDefaultAsync(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId, cancellationToken);

    /// <summary>Checks that all people are members of the active space.</summary>
    /// <param name="userIds">The distinct user ids.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>Whether everyone is a member.</returns>
    public async Task<bool> AreMembersAsync(IReadOnlyList<Guid> userIds, CancellationToken cancellationToken) =>
        await dbContext.UserSpaces.CountAsync(
            link => link.SpaceId == currentUser.ActiveSpaceId && userIds.Contains(link.UserId), cancellationToken) == userIds.Count;
}
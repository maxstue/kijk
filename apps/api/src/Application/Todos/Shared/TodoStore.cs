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
    /// completed twice and nobody who leaves is assigned.
    /// </summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The transaction; the caller commits it.</returns>
    public async Task<IDbContextTransaction> BeginAsync(CancellationToken cancellationToken)
    {
        var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        await membershipRemover.LockSpaceAsync(currentUser.ActiveSpaceId!.Value, cancellationToken);
        return transaction;
    }

    /// <summary>
    /// Checks again that the user may change todos. Their membership may have changed while the request waited in
    /// <see cref="BeginAsync" />, after the endpoint checked it.
    /// </summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns><see langword="null" /> when allowed, otherwise the error.</returns>
    public Task<Error?> AuthorizeAsync(CancellationToken cancellationToken) =>
        dbContext.AuthorizeSpaceAsync(currentUser.Id, currentUser.ActiveSpaceId!.Value, SpacePermissions.Todos.Manage, cancellationToken);

    /// <summary>Finds a todo of the active space with its assignees.</summary>
    /// <param name="id">The todo id.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The todo, or <see langword="null" />.</returns>
    public Task<Todo?> FindAsync(Guid id, CancellationToken cancellationToken) =>
        dbContext.Todos
            .Include(item => item.Assignees)
            .ThenInclude(item => item.User)
            .FirstOrDefaultAsync(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId, cancellationToken);

    /// <summary>Checks that all people are members of the active space, and loads them for the response.</summary>
    /// <param name="userIds">The distinct user ids.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>Whether everyone is a member.</returns>
    public async Task<bool> AreMembersAsync(IReadOnlyList<Guid> userIds, CancellationToken cancellationToken)
    {
        var members = await dbContext.Users
            .Where(user => userIds.Contains(user.Id) && user.UserSpaces.Any(link => link.SpaceId == currentUser.ActiveSpaceId))
            .ToListAsync(cancellationToken);
        return members.Count == userIds.Count;
    }
}
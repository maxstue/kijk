using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Authorization;
using Kijk.Domain.Entities;

namespace Kijk.Application.Spaces.Shared;

/// <summary>
/// Takes a person out of a shared space. This is the only place that decides what happens to their data: their
/// private accounts, transactions, imports, budgets and rules are deleted, their pending invitations are revoked, and
/// shared data they created stays for the other members and is attributed to one of them. They no longer take turns with
/// todos, whose history stays without their name. Their data export is deleted too, because it contains data of the space.
/// </summary>
public sealed class MembershipRemover(IAppDbContext dbContext, TimeProvider timeProvider)
{
    /// <summary>
    /// Locks the space row until the surrounding transaction ends, so membership checks and changes in the space run
    /// one after another. Call inside a transaction; lock several spaces in ascending id order.
    /// </summary>
    /// <param name="spaceId">The space.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>The locked space, or <see langword="null" /> when it does not exist.</returns>
    public Task<Space?> LockSpaceAsync(Guid spaceId, CancellationToken cancellationToken) =>
        dbContext.Spaces
            .FromSqlInterpolated($"SELECT * FROM spaces WHERE id = {spaceId} FOR UPDATE")
            .SingleOrDefaultAsync(cancellationToken);

    /// <summary>
    /// Returns whether the member is the space's only administrator. Administrators are the members who may delete
    /// the space. Call after <see cref="LockSpaceAsync" /> so the answer stays true until the transaction ends.
    /// </summary>
    /// <param name="spaceId">The space.</param>
    /// <param name="userId">The member.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>Whether no other administrator would remain without the member.</returns>
    public async Task<bool> IsLastAdminAsync(Guid spaceId, Guid userId, CancellationToken cancellationToken)
    {
        var admins = dbContext.UserSpaces.Where(link => link.SpaceId == spaceId && link.Role.Permissions.Any(permission => permission.Name == SpacePermissions.Space.Delete));
        return await admins.AnyAsync(link => link.UserId == userId, cancellationToken)
            && !await admins.AnyAsync(link => link.UserId != userId, cancellationToken);
    }

    /// <summary>
    /// Removes the member and their private data from a shared space that keeps at least one other member. If no
    /// administrator would remain, the longest-standing other member becomes one; leaving and removing reject that
    /// case beforehand, so only the account deletion relies on it. Call inside a transaction after
    /// <see cref="LockSpaceAsync" />.
    /// </summary>
    /// <param name="spaceId">The shared space.</param>
    /// <param name="userId">The member who goes.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>A task that completes when the membership is gone.</returns>
    public async Task RemoveAsync(Guid spaceId, Guid userId, CancellationToken cancellationToken)
    {
        // Private data is the user's alone and goes with them.
        var privateAccounts = dbContext.Accounts.Where(item => item.SpaceId == spaceId && item.OwnerId == userId).Select(item => item.Id);
        var privateJobs = dbContext.ImportJobs.Where(item => privateAccounts.Contains(item.AccountId)).Select(item => item.Id);
        await dbContext.Transactions.Where(item => item.AccountId != null && privateAccounts.Contains(item.AccountId.Value)).ExecuteDeleteAsync(cancellationToken);
        await dbContext.ImportCandidates.Where(item => privateJobs.Contains(item.ImportJobId)).ExecuteDeleteAsync(cancellationToken);
        await dbContext.ImportFiles.Where(item => privateJobs.Contains(item.ImportJobId)).ExecuteDeleteAsync(cancellationToken);
        await dbContext.ImportJobs.Where(item => privateAccounts.Contains(item.AccountId)).ExecuteDeleteAsync(cancellationToken);
        await dbContext.Accounts.Where(item => item.SpaceId == spaceId && item.OwnerId == userId).ExecuteDeleteAsync(cancellationToken);
        await dbContext.Budgets.Where(item => item.SpaceId == spaceId && item.OwnerId == userId).ExecuteDeleteAsync(cancellationToken);
        await dbContext.CategoryRules.Where(item => item.SpaceId == spaceId && item.OwnerId == userId).ExecuteDeleteAsync(cancellationToken);

        // An export still contains the data of the space. A running one stops when its row is gone.
        await dbContext.DataExports.Where(item => item.UserId == userId).ExecuteDeleteAsync(cancellationToken);

        // Nobody should receive an invitation from someone who is no longer in the space. The invitation cleanup
        // deletes the addresses the authentication provider holds for them.
        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        await dbContext.SpaceInvitations
            .Where(item => item.SpaceId == spaceId && item.CreatedById == userId)
            .Unclosed()
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.RevokedAt, utcNow), cancellationToken);

        // Shared data stays for the other members and is attributed to one of them, an administrator if possible.
        var others = await dbContext.UserSpaces
            .Where(link => link.SpaceId == spaceId && link.UserId != userId)
            .Select(link => new
            {
                Link = link,
                IsAdmin = link.Role.Permissions.Any(permission => permission.Name == SpacePermissions.Space.Delete)
            })
            .OrderByDescending(item => item.IsAdmin)
            .ThenBy(item => item.Link.CreatedAt)
            .ToListAsync(cancellationToken);
        var successor = others[0];
        if (!successor.IsAdmin)
        {
            var admin = await dbContext.Roles.FirstAsync(role => role.Id == SpaceRoles.Admin.Id, cancellationToken);
            successor.Link.ChangeRole(admin);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        var successorId = successor.Link.UserId;
        await dbContext.Transactions.Where(item => item.SpaceId == spaceId && item.CreatedById == userId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.CreatedById, successorId), cancellationToken);
        await dbContext.Budgets.Where(item => item.SpaceId == spaceId && item.CreatedById == userId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.CreatedById, successorId), cancellationToken);
        await dbContext.Limits.Where(item => item.SpaceId == spaceId && item.CreatedById == userId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.CreatedById, successorId), cancellationToken);
        await dbContext.ImportJobs.Where(item => item.SpaceId == spaceId && item.CreatedById == userId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.CreatedById, successorId), cancellationToken);
        await RemoveFromTodosAsync(spaceId, userId, cancellationToken);
        // The membership carries the default flag, so a removed default space simply stops being the default.
        await dbContext.UserSpaces.Where(link => link.SpaceId == spaceId && link.UserId == userId).ExecuteDeleteAsync(cancellationToken);
    }

    private async Task RemoveFromTodosAsync(Guid spaceId, Guid userId, CancellationToken cancellationToken)
    {
        var todos = await dbContext.Todos
            .Include(item => item.Assignees)
            .Where(item => item.SpaceId == spaceId && item.Assignees.Any(assignee => assignee.UserId == userId))
            .ToListAsync(cancellationToken);
        foreach (var todo in todos)
        {
            todo.RemoveAssignee(userId);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        var completions = dbContext.TodoCompletions.Where(item => item.Todo.SpaceId == spaceId);
        await completions.Where(item => item.CompletedById == userId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.CompletedById, (Guid?)null), cancellationToken);
        await completions.Where(item => item.AssigneeId == userId)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.AssigneeId, (Guid?)null), cancellationToken);
    }
}
using Kijk.Application.Shared.Identity;
using Kijk.Application.Shared.Jobs;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Spaces.Shared;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Users.Delete;

/// <summary>Deletes a user's account and all their data in the background.</summary>
/// <param name="UserId">The Kijk user.</param>
/// <param name="AuthId">The authentication provider's user id, kept so a retry can still delete the identity.</param>
public sealed record DeleteUserAccount(Guid UserId, string AuthId);

/// <summary>
/// Deletes a user and everything that belongs only to them: their personal space, shared spaces they are the only
/// member of, their private accounts, transactions, imports, budgets and rules, their unused units and their identity
/// at the authentication provider. Shared data they created stays in the space for the other members and is
/// attributed to another member; if no administrator would remain, that member becomes one.
/// </summary>
public sealed class AccountEraser(
    IAppDbContext dbContext,
    IIdentityProvider identityProvider,
    IJobQueue queue,
    MembershipRemover membershipRemover,
    ILogger<AccountEraser> logger)
{
    /// <summary>Runs the deletion. It can run again after a failure.</summary>
    /// <param name="message">The user to delete.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>A task that completes when the account is gone.</returns>
    public async Task EraseAsync(DeleteUserAccount message, CancellationToken cancellationToken)
    {
        if (await dbContext.Users.AnyAsync(item => item.Id == message.UserId, cancellationToken))
        {
            await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
            var providerIds = await EraseDataAsync(message.UserId, message.AuthId, cancellationToken);
            if (providerIds.Length > 0)
            {
                await queue.SaveChangesAndEnqueueAsync(new DeleteProviderInvitations(providerIds), cancellationToken);
            }
            else
            {
                await transaction.CommitAsync(cancellationToken);
            }
        }

        // Last, so a failure here retries the job and only this step remains.
        await identityProvider.DeleteAsync(message.AuthId, cancellationToken);
        if (logger.IsEnabled(LogLevel.Information))
        {
            logger.LogInformation("Deleted account {UserId}", message.UserId);
        }
    }

    private async Task<string[]> EraseDataAsync(Guid userId, string authId, CancellationToken cancellationToken)
    {
        // Lock the shared spaces first, in a fixed order, so members who leave at the same time cannot leave a space
        // without an administrator or with a stale member count.
        var sharedSpaceIds = await dbContext.UserSpaces
            .Where(link => link.UserId == userId && !link.Space.IsPersonal)
            .Select(link => link.SpaceId)
            .Order()
            .ToListAsync(cancellationToken);
        foreach (var spaceId in sharedSpaceIds)
        {
            await membershipRemover.LockSpaceAsync(spaceId, cancellationToken);
        }

        var memberships = await dbContext.UserSpaces
            .Where(link => link.UserId == userId)
            .Select(link => new { link.SpaceId, link.Space.IsPersonal, Members = link.Space.UserSpaces.Count })
            .ToListAsync(cancellationToken);
        var erasedSpaceIds = memberships.Where(item => item.IsPersonal || item.Members == 1).Select(item => item.SpaceId).ToList();

        var invitations = dbContext.SpaceInvitations.Where(item =>
                erasedSpaceIds.Contains(item.SpaceId) || item.CreatedById == userId || item.AcceptedById == userId || item.InviteeAuthId == authId);
        var providerIds = await SpaceInvitationErasure.StageAsync(dbContext, invitations, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        foreach (var membership in memberships)
        {
            if (membership.IsPersonal || membership.Members == 1)
            {
                await SpaceDataEraser.EraseAsync(dbContext, membership.SpaceId, cancellationToken);
            }
            else
            {
                await membershipRemover.RemoveAsync(membership.SpaceId, userId, cancellationToken);
            }
        }

        await dbContext.Users.Where(item => item.Id == userId).ExecuteDeleteAsync(cancellationToken);
        return providerIds;
    }
}
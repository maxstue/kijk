using Kijk.Application.Shared.Authorization;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Spaces.Shared;
using Kijk.Domain.Authorization;
using Kijk.Shared;

namespace Kijk.Application.Spaces.RemoveMember;

/// <summary>
/// Removes another member from a shared space.
/// </summary>
public sealed class RemoveMemberHandler(IAppDbContext dbContext, CurrentUser currentUser, MembershipRemover membershipRemover)
{
    /// <summary>
    /// Removes a member when the current user's role allows removing members. The member's private data in the space
    /// is deleted and shared data they created stays for the others. Users leave a space instead of removing
    /// themselves, and the last administrator cannot be removed.
    /// </summary>
    /// <param name="spaceId">The space identifier.</param>
    /// <param name="userId">The identifier of the member to remove.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>Whether the member was removed.</returns>
    public async Task<Result<bool>> HandleAsync(Guid spaceId, Guid userId, CancellationToken cancellationToken)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        // Removals, departures and role changes in this space check their rules after the previous change commits.
        var space = await membershipRemover.LockSpaceAsync(spaceId, cancellationToken);
        if (space is null)
        {
            return Error.NotFound("Space could not be found");
        }

        if (await dbContext.AuthorizeSpaceAsync(currentUser.Id, spaceId, SpacePermissions.Members.Remove, cancellationToken) is { } error)
        {
            return error;
        }

        if (userId == currentUser.Id)
        {
            return Error.Validation("You cannot remove yourself from a space. Leave the space instead");
        }

        if (!await dbContext.UserSpaces.AnyAsync(link => link.SpaceId == spaceId && link.UserId == userId, cancellationToken))
        {
            return Error.NotFound("Space member could not be found");
        }

        if (space.IsPersonal)
        {
            return Error.Conflict("Nobody can be removed from a personal space");
        }

        if (await membershipRemover.IsLastAdminAsync(spaceId, userId, cancellationToken))
        {
            return Error.Conflict("The last admin of a space cannot be removed");
        }

        await membershipRemover.RemoveAsync(spaceId, userId, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }
}
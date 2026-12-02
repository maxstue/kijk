using Kijk.Application.Shared.Persistence;
using Kijk.Application.Spaces.Shared;
using Kijk.Shared;

namespace Kijk.Application.Spaces.Leave;

/// <summary>
/// Lets the current user leave a shared space.
/// </summary>
public sealed class LeaveHandler(IAppDbContext dbContext, CurrentUser currentUser, MembershipRemover membershipRemover)
{
    /// <summary>
    /// Leaves a shared space. Every member may leave; their private data in the space is deleted and shared data they
    /// created stays for the others. Personal spaces cannot be left, and the last administrator must first make
    /// someone else an administrator or delete the space.
    /// </summary>
    /// <param name="spaceId">The space identifier.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>Whether the user left the space.</returns>
    public async Task<Result<bool>> HandleAsync(Guid spaceId, CancellationToken cancellationToken)
    {
        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var space = await membershipRemover.LockSpaceAsync(spaceId, cancellationToken);
        if (space is null || !await dbContext.UserSpaces.AnyAsync(link => link.SpaceId == spaceId && link.UserId == currentUser.Id, cancellationToken))
        {
            return Error.NotFound("Space could not be found");
        }

        if (space.IsPersonal)
        {
            return Error.Conflict("A personal space cannot be left");
        }

        if (await membershipRemover.IsLastAdminAsync(spaceId, currentUser.Id, cancellationToken))
        {
            return Error.Conflict("You are the last admin of this space. Make another member an admin or delete the space");
        }

        await membershipRemover.RemoveAsync(spaceId, currentUser.Id, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }
}
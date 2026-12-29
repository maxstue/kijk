using Kijk.Domain.Entities;

namespace Kijk.Application.Shared.Persistence;

/// <summary>Lets changes that depend on the members of a space run one after another.</summary>
public static class SpaceLock
{
    /// <summary>
    /// Locks the space row until the surrounding transaction ends, so membership checks and changes in the space run
    /// one after another. Call inside a transaction; lock several spaces in ascending id order.
    /// </summary>
    /// <param name="dbContext">The database context.</param>
    /// <param name="spaceId">The space.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>The locked space, or <see langword="null" /> when it does not exist.</returns>
    public static Task<Space?> LockSpaceAsync(this IAppDbContext dbContext, Guid spaceId, CancellationToken cancellationToken) =>
        dbContext.Spaces
            .FromSqlInterpolated($"SELECT * FROM spaces WHERE id = {spaceId} FOR UPDATE")
            .SingleOrDefaultAsync(cancellationToken);
}
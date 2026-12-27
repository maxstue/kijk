using Kijk.Application.Limits.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Limits.Delete;

/// <summary>Deletes consumption limits owned by the active space.</summary>
public sealed class DeleteHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>Deletes the limit of a resource and those of its rooms.</summary>
    /// <param name="id">The limit id.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns><see langword="true" />, or a not-found error.</returns>
    public async Task<Result<bool>> HandleAsync(Guid id, CancellationToken cancellationToken)
    {
        var limit = await dbContext.Limits
            .FirstOrDefaultAsync(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId && item.Room == null, cancellationToken);
        if (limit is null)
        {
            return Error.NotFound("Consumption limit could not be found");
        }

        dbContext.Limits.Remove(limit);
        dbContext.Limits.RemoveRange(await dbContext.Limits.RoomsOf(limit).ToListAsync(cancellationToken));
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }
}
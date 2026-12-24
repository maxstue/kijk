using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Costs.Delete;

/// <summary>Handler for deleting a cost.</summary>
public sealed class DeleteHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>Deletes a cost of the active space.</summary>
    /// <param name="id">The cost id.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns><see langword="true" />, or a not-found error.</returns>
    public async Task<Result<bool>> HandleAsync(Guid id, CancellationToken cancellationToken)
    {
        var deleted = await dbContext.ResourceCosts
            .Where(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId)
            .ExecuteDeleteAsync(cancellationToken);
        if (deleted == 0)
        {
            return Error.NotFound("Cost could not be found");
        }

        return true;
    }
}
using Kijk.Application.Resources.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Resources.Delete;

/// <summary>
/// Handler for the delete a resource.
/// </summary>
public class DeleteHandler(IAppDbContext dbContext, CurrentUser currentUser, ILogger<DeleteHandler> logger)
{
    /// <summary>Deletes an unused custom resource of the active space.</summary>
    /// <param name="id">The resource id.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns><see langword="true" />, or a not-found/conflict error.</returns>
    public async Task<Result<bool>> HandleAsync(Guid id, CancellationToken cancellationToken)
    {
        var resourceResult = await ResourceHelpers.GetModifiableResourceAsync(dbContext, currentUser, id, cancellationToken);
        if (resourceResult.IsError)
        {
            logger.LogWarning("User '{UserId}' could not manage resource '{ResourceId}': {Reason}", currentUser.Id, id, resourceResult.Error.Description);
            return resourceResult.Error;
        }

        var resource = resourceResult.Value;

        var consumptionCount = await dbContext.Consumptions
            .CountAsync(consumption => consumption.ResourceId == id, cancellationToken);
        var limitCount = await dbContext.Limits
            .CountAsync(limit => limit.ResourceId == id && limit.Room == null, cancellationToken);
        var costCount = await dbContext.ResourceCosts
            .CountAsync(cost => cost.ResourceId == id, cancellationToken);
        if (consumptionCount > 0 || limitCount > 0 || costCount > 0)
        {
            logger.LogWarning(
                "Resource '{ResourceId}' cannot be deleted because it is used by {ConsumptionCount} consumptions, {LimitCount} consumption limits and {CostCount} costs",
                id,
                consumptionCount,
                limitCount,
                costCount);
            return Error.Conflict(
                $"Resource cannot be deleted because it is used by {consumptionCount} consumption(s), {limitCount} consumption limit(s) and {costCount} cost(s)");
        }

        dbContext.Resources.Remove(resource);

        await dbContext.SaveChangesAsync(cancellationToken);

        return true;
    }
}
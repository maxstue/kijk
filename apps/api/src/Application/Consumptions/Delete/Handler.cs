using Kijk.Application.Limits.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Services;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Consumptions.Delete;

/// <summary>
/// Handler for deleting a consumption.
/// </summary>
public class DeleteHandler(
    IAppDbContext dbContext,
    CurrentUser currentUser,
    TimeProvider timeProvider,
    ILogger<DeleteHandler> logger)
{
    /// <summary>Deletes a consumption of the active space and recalculates later meter readings.</summary>
    /// <param name="id">The consumption id.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns><see langword="true" />, or a not-found error.</returns>
    public async Task<Result<bool>> HandleAsync(Guid id, CancellationToken cancellationToken)
    {
        var foundEntity = await dbContext.Consumptions
            .Include(item => item.Meter)
            .FirstOrDefaultAsync(x => x.Id == id && x.SpaceId == currentUser.ActiveSpaceId, cancellationToken);
        if (foundEntity == null)
        {
            logger.LogWarning("Consumption with id '{Id}' not found", id);
            return Error.NotFound("Consumption not found");
        }

        var remainingConsumptions = await dbContext.Consumptions
            .Include(item => item.Meter)
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId
                           && item.ResourceId == foundEntity.ResourceId
                           && item.Id != foundEntity.Id)
            .ToListAsync(cancellationToken);
        var before = LimitOccurrence.Capture(remainingConsumptions.Append(foundEntity));

        var calculation = ConsumptionTimelineCalculator.Recalculate(remainingConsumptions.Where(item => item.MeterId == foundEntity.MeterId));
        if (calculation.IsError)
        {
            logger.LogWarning(
                "Could not delete consumption '{ConsumptionId}': {Reason}",
                id,
                calculation.Error.Description);
            return calculation.Error;
        }

        dbContext.Consumptions.Remove(foundEntity);
        await LimitOccurrence.RecordAsync(
            dbContext,
            foundEntity.SpaceId,
            before,
            remainingConsumptions,
            timeProvider.GetUtcNow().UtcDateTime,
            cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        return true;
    }
}
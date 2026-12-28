using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Limits.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Resources;
using Kijk.Application.Units.Shared;
using Kijk.Domain.Entities;
using Kijk.Domain.Services;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Consumptions.Update;

/// <summary>
/// Handler for updating consumption.
/// </summary>
public class UpdateHandler(
    IAppDbContext dbContext,
    CurrentUser currentUser,
    TimeProvider timeProvider,
    IUnitConversionService unitConversionService,
    ILogger<UpdateHandler> logger)
{
    /// <summary>Updates a consumption of the active space and recalculates affected meter readings.</summary>
    /// <param name="id">The consumption id.</param>
    /// <param name="request">The changes.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The updated consumption and the limits it reached.</returns>
    public async Task<Result<UpdateConsumptionResponse>> HandleAsync(Guid id, UpdateConsumptionRequest request, CancellationToken cancellationToken)
    {
        var space = await dbContext.Spaces
            .Include(x => x.Consumptions)
            .FirstOrDefaultAsync(x => x.Id == currentUser.ActiveSpaceId, cancellationToken);

        if (space is null)
        {
            logger.LogWarning("Space with id '{Id}' was not found", currentUser.ActiveSpaceId);
            return Error.NotFound("Space not found");
        }

        var existingResourceUsage = await dbContext.Consumptions
            .Include(resourceUsage => resourceUsage.Resource.Unit)
            .Include(resourceUsage => resourceUsage.Meter)
            .FirstOrDefaultAsync(x => x.Id == id && x.SpaceId == currentUser.ActiveSpaceId, cancellationToken);
        if (existingResourceUsage is null)
        {
            logger.LogWarning("Resource consumption with id '{Id}' was not found", id);
            return Error.NotFound("Consumption not found");
        }
        var originalMeterId = existingResourceUsage.MeterId;
        var originalResourceId = existingResourceUsage.ResourceId;
        var resourceId = request.ResourceId ?? originalResourceId;
        Meter? destinationMeter = null;
        if (resourceId != originalResourceId || request.MeterId is { } meterId && meterId != originalMeterId)
        {
            var resource = await dbContext.GetUserAvailableResources(currentUser)
                .Include(item => item.Unit)
                .FirstOrDefaultAsync(item => item.Id == resourceId, cancellationToken);
            if (resource is null)
            {
                logger.LogWarning("Resource with id '{ResourceId}' is not available to user '{UserId}'", resourceId, currentUser.Id);
                return Error.NotFound("Resource is not available in the active space");
            }

            var selection = await MeterSelection.SelectAsync(dbContext, space, resource, request.MeterId, cancellationToken);
            if (selection.IsError)
            {
                return selection.Error;
            }

            destinationMeter = selection.Value;
        }

        // Limits cover whole resources or rooms, so every entry of the affected ones is needed.
        var affected = await dbContext.Consumptions
            .Include(item => item.Meter)
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId
                           && (item.ResourceId == originalResourceId || item.ResourceId == resourceId))
            .ToListAsync(cancellationToken);
        var before = LimitOccurrence.Capture(affected);

        if (ApplyChanges(existingResourceUsage, request, destinationMeter) is { } changeError)
        {
            return changeError;
        }

        if (RecalculateMeters(affected, originalMeterId, destinationMeter?.Id) is { } calculationError)
        {
            logger.LogWarning(
                "Could not update consumption '{ConsumptionId}': {Reason}",
                id,
                calculationError.Description);
            return calculationError;
        }

        var reachedLimits = await LimitOccurrence.RecordAsync(
            dbContext,
            space.Id,
            before,
            affected,
            timeProvider.GetUtcNow().UtcDateTime,
            cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new UpdateConsumptionResponse(existingResourceUsage.ToResponse(), reachedLimits);
    }

    /// <summary>Recalculates the original meter and, when the consumption moved, its new meter.</summary>
    private static Error? RecalculateMeters(List<Consumption> consumptions, Guid originalMeterId, Guid? destinationMeterId)
    {
        var calculation = ConsumptionTimelineCalculator.Recalculate(consumptions.Where(item => item.MeterId == originalMeterId));
        if (calculation.IsSuccess && destinationMeterId is not null)
        {
            calculation = ConsumptionTimelineCalculator.Recalculate(consumptions.Where(item => item.MeterId == destinationMeterId));
        }

        return calculation.IsError ? calculation.Error : null;
    }

    /// <summary>
    /// Applies the requested changes; when the resource changes without a new value, the value is converted into the
    /// unit of the new resource.
    /// </summary>
    private Error? ApplyChanges(Consumption consumption, UpdateConsumptionRequest request, Meter? destinationMeter)
    {
        var requestedDate = request.Date ?? consumption.Date;
        consumption.Name = request.Name ?? consumption.Name;
        if (request.Description is not null)
        {
            consumption.Describe(request.Description);
        }

        if (request.Value.HasValue)
        {
            consumption.Value = request.Value.Value;
        }
        else if (destinationMeter is not null && destinationMeter.ResourceId != consumption.ResourceId)
        {
            var converted = unitConversionService.Convert(consumption.Value, consumption.Resource.Unit, destinationMeter.Resource.Unit);
            if (converted.IsError)
            {
                return converted.Error;
            }

            consumption.Value = converted.Value;
        }

        var valueType = request.ValueType is { } requestedType ? (ConsumptionValueType)requestedType : consumption.ValueType;
        var startsNewMeterSegment = request.StartsNewMeterSegment ?? consumption.StartsNewMeterSegment;
        if (startsNewMeterSegment && valueType != ConsumptionValueType.Absolute)
        {
            return Error.Validation("A new meter segment must start with an absolute meter reading");
        }

        consumption.ValueType = valueType;
        consumption.StartsNewMeterSegment = startsNewMeterSegment;
        if (destinationMeter is not null)
        {
            consumption.MoveTo(destinationMeter);
        }

        consumption.Date = new DateTime(requestedDate.Year, requestedDate.Month, requestedDate.Day, 0, 0, 0, DateTimeKind.Utc);
        return null;
    }
}
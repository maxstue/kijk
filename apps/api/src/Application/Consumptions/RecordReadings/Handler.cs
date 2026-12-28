using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Limits.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Resources;
using Kijk.Domain.Entities;
using Kijk.Domain.Services;
using Kijk.Domain.ValueObjects;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Consumptions.RecordReadings;

/// <summary>
/// Handler for recording the readings of several meters at once.
/// </summary>
public sealed class RecordReadingsHandler(
    IAppDbContext dbContext,
    CurrentUser currentUser,
    TimeProvider timeProvider,
    ILogger<RecordReadingsHandler> logger)
{
    /// <summary>
    /// Records all readings in the active space, or none when one of them is invalid. A replaced meter gets the final
    /// reading of the old meter and the initial reading of the new one as additional entries.
    /// </summary>
    /// <param name="request">The readings.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The created entries and the limits they reached, or an error that names the affected meter.</returns>
    public async Task<Result<RecordReadingsResponse>> HandleAsync(RecordReadingsRequest request, CancellationToken cancellationToken)
    {
        var space = await dbContext.Spaces.FirstOrDefaultAsync(item => item.Id == currentUser.ActiveSpaceId, cancellationToken);
        if (space is null)
        {
            logger.LogWarning("Space with id {SpaceId} not found", currentUser.ActiveSpaceId);
            return Error.NotFound("Space not found");
        }

        var resourceIds = request.Readings.Select(item => item.ResourceId).Distinct().ToList();
        var resources = await dbContext.GetUserAvailableResources(currentUser)
            .Include(item => item.Unit)
            .Where(item => resourceIds.Contains(item.Id))
            .ToDictionaryAsync(item => item.Id, cancellationToken);
        var existing = await dbContext.Consumptions
            .Include(item => item.Meter)
            .Where(item => item.SpaceId == space.Id && resourceIds.Contains(item.ResourceId))
            .ToListAsync(cancellationToken);
        var before = LimitOccurrence.Capture(existing);

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var recorded = new List<Consumption>();
        foreach (var reading in request.Readings)
        {
            if (!resources.TryGetValue(reading.ResourceId, out var resource))
            {
                return Error.NotFound("Resource is not available in the active space");
            }

            var meter = await MeterSelection.SelectAsync(dbContext, space, resource, reading.MeterId, cancellationToken);
            if (meter.IsError)
            {
                return Prefix(meter.Error, resource.Name);
            }

            foreach (var value in ToConsumptionReadings(reading))
            {
                var consumption = Consumption.Create(resource.Name, meter.Value, request.Date, value);
                // Entries of the same day are ordered by creation time; one microsecond is the precision of PostgreSQL.
                consumption.CreatedAt = now.AddMicroseconds(recorded.Count);
                recorded.Add(consumption);
            }

            // A replacement creates several entries; the last one is the current reading.
            recorded[^1].Describe(reading.Description);

            var timeline = existing.Concat(recorded).Where(item => item.MeterId == meter.Value.Id);
            var calculation = ConsumptionTimelineCalculator.Recalculate(timeline);
            if (calculation.IsError)
            {
                logger.LogWarning("Could not record readings because the one of meter '{MeterId}' is invalid", meter.Value.Id);
                return Prefix(calculation.Error, Label(meter.Value));
            }
        }

        dbContext.Consumptions.AddRange(recorded);
        var reachedLimits = await LimitOccurrence.RecordAsync(dbContext, space.Id, before, existing.Concat(recorded).ToList(), now, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new RecordReadingsResponse(recorded.Select(item => item.ToResponse()).ToList(), reachedLimits);
    }

    private static IEnumerable<ConsumptionReading> ToConsumptionReadings(MeterReadingRequest reading)
    {
        if (reading.Replacement is { } replacement)
        {
            yield return Absolute(replacement.FinalReading);
            yield return Absolute(replacement.InitialReading, startsNewMeterSegment: true);
            // Read on the day of the replacement: the initial reading already is the current one.
            if (reading.Value == replacement.InitialReading)
            {
                yield break;
            }
        }

        yield return new(reading.Value, (ConsumptionValueType)reading.ValueType, CalculatedConsumption: 0m);
    }

    private static ConsumptionReading Absolute(decimal value, bool startsNewMeterSegment = false) =>
        new(value, ConsumptionValueType.Absolute, CalculatedConsumption: 0m, startsNewMeterSegment);

    private static Error Prefix(Error error, string label) =>
        Error.Custom(error.Type, error.Code, $"{label}: {error.Description}");

    private static string Label(Meter meter) =>
        string.Join(" · ", new[] { meter.Room, meter.Resource.Name, meter.Name }.Where(item => item is not null));
}
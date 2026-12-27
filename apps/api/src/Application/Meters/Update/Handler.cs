using Kijk.Application.Limits.Shared;
using Kijk.Application.Meters.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Meters.Update;

/// <summary>Handler for renaming, moving and archiving a meter.</summary>
public class UpdateHandler(IAppDbContext dbContext, CurrentUser currentUser, TimeProvider timeProvider, ILogger<UpdateHandler> logger)
{
    /// <summary>Replaces name, room and archive state of a meter of the active space. Its entries stay unchanged.
    /// Limits of a room follow the last meter that leaves it, so renaming a room does not leave them without meters.</summary>
    /// <param name="id">The meter id.</param>
    /// <param name="request">The new state.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The updated meter, or a not-found/conflict error.</returns>
    public async Task<Result<MeterResponse>> HandleAsync(Guid id, UpdateMeterRequest request, CancellationToken cancellationToken)
    {
        var meter = await dbContext.Meters
            .FirstOrDefaultAsync(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId, cancellationToken);
        if (meter is null)
        {
            logger.LogWarning("Meter with id '{MeterId}' not found", id);
            return Error.NotFound("Meter not found");
        }

        var previousRoom = meter.Room;
        var changesRoom = !string.Equals(previousRoom, request.Room?.Trim(), StringComparison.OrdinalIgnoreCase);
        // The entries of a moved meter count towards the limits of its new room.
        var consumptions = changesRoom
            ? await dbContext.Consumptions
                .Include(item => item.Meter)
                .Where(item => item.SpaceId == meter.SpaceId && item.ResourceId == meter.ResourceId)
                .ToListAsync(cancellationToken)
            : [];
        var before = LimitOccurrence.Capture(consumptions);
        meter.Update(request.Name, request.Room, request.IsArchived);
        if (await MeterHelpers.FindConflictAsync(dbContext, meter, cancellationToken) is { } conflict)
        {
            return conflict;
        }

        if (changesRoom)
        {
            // Before limits follow the meter: a limit that only takes over the new room name is not reached anew.
            await LimitOccurrence.RecordAsync(
                dbContext, meter.SpaceId, before, consumptions, timeProvider.GetUtcNow().UtcDateTime, cancellationToken);
        }

        await MoveLimitsAsync(meter, previousRoom, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        return meter.ToResponse();
    }

    private async Task MoveLimitsAsync(Meter meter, string? previousRoom, CancellationToken cancellationToken)
    {
        if (previousRoom is null || meter.Room is null || previousRoom == meter.Room)
        {
            return;
        }

        var isRoomInUse = await dbContext.Meters.AnyAsync(
            item => item.Id != meter.Id && item.SpaceId == meter.SpaceId && item.ResourceId == meter.ResourceId && item.Room == previousRoom,
            cancellationToken);
        if (isRoomInUse)
        {
            return;
        }

        var limits = await dbContext.Limits
            .Where(item => item.SpaceId == meter.SpaceId && item.ResourceId == meter.ResourceId)
            .Where(item => item.Room == previousRoom || item.Room == meter.Room)
            .ToListAsync(cancellationToken);
        // The new room keeps the limit it already has for the same period.
        foreach (var limit in limits.GroupBy(item => item.Period).Where(group => group.Count() == 1).Select(group => group.Single()))
        {
            limit.Room = meter.Room;
        }
    }
}
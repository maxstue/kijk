using Kijk.Application.Limits.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Limits.Update;

/// <summary>
/// Updates consumption limits owned by the active space.
/// </summary>
public sealed class UpdateHandler(IAppDbContext dbContext, CurrentUser currentUser, TimeProvider timeProvider)
{
    /// <summary>Updates the limit of a resource and those of its rooms.</summary>
    /// <param name="id">The limit id.</param>
    /// <param name="request">The new limit data.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The updated limit with its current evaluation.</returns>
    public async Task<Result<LimitResponse>> HandleAsync(
        Guid id,
        UpdateLimitRequest request,
        CancellationToken cancellationToken)
    {
        var limit = await dbContext.Limits
            .Include(item => item.Resource.Unit)
            .Include(item => item.CreatedBy)
            .Include(item => item.Space)
            .FirstOrDefaultAsync(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId && item.Room == null, cancellationToken);
        if (limit is null)
        {
            return Error.NotFound("Consumption limit could not be found");
        }

        var previousRooms = await dbContext.Limits.RoomsOf(limit).ToListAsync(cancellationToken);
        var rooms = await RoomLimits.ResolveAsync(
            dbContext, limit.SpaceId, limit.ResourceId, request.Rooms, previousRooms.Select(item => item.Room!), cancellationToken);
        if (rooms.IsError)
        {
            return rooms.Error;
        }

        if (request.Period != limit.Period
            && await dbContext.Limits.AnyAsync(
                item => item.SpaceId == limit.SpaceId && item.ResourceId == limit.ResourceId && item.Period == request.Period,
                cancellationToken))
        {
            return Error.Conflict("A consumption limit already exists for this resource and period");
        }

        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        var consumptions = await dbContext.Consumptions
            .Include(item => item.Meter)
            .Where(item => item.SpaceId == limit.SpaceId && item.ResourceId == limit.ResourceId)
            .AsNoTracking()
            .ToListAsync(cancellationToken);
        var settings = new LimitSettings(
            request.Name.Trim(),
            request.Description?.Trim(),
            request.Limit,
            request.Period,
            request.Active);

        ApplySettings(limit, settings);
        var roomLimits = rooms.Value.Select(ApplyRoom).ToList();
        dbContext.Limits.RemoveRange(previousRooms.Except(roomLimits));
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            var ids = roomLimits.Prepend(limit).Select(item => item.Id).ToList();
            var duplicateExists = await dbContext.Limits
                .AsNoTracking()
                .AnyAsync(
                    item => !ids.Contains(item.Id)
                            && item.SpaceId == limit.SpaceId
                            && item.ResourceId == limit.ResourceId
                            && item.Period == request.Period,
                    cancellationToken);
            if (!duplicateExists)
            {
                throw;
            }

            return Error.Conflict("A consumption limit already exists for this resource and period");
        }

        return LimitEvaluation.ToResponse(limit, roomLimits, consumptions, utcNow);

        void ApplySettings(Limit item, LimitSettings itemSettings)
        {
            var wasReached = item.Active && item.Period == itemSettings.Period && IsReached(item);
            item.Update(itemSettings);
            item.RecordOccurrence(wasReached, IsReached(item), utcNow);
        }

        Limit ApplyRoom(RoomLimitRequest room)
        {
            var roomSettings = settings with { Threshold = room.Limit, Room = room.Room };
            if (previousRooms.Find(item => item.Room == room.Room) is { } previous)
            {
                ApplySettings(previous, roomSettings);
                return previous;
            }

            var added = Limit.Create(roomSettings, limit.Resource, limit.CreatedBy, limit.Space);
            added.RecordOccurrence(wasReached: false, IsReached(added), utcNow);
            dbContext.Limits.Add(added);
            return added;
        }

        bool IsReached(Limit item) => LimitEvaluation.Evaluate(item, consumptions, utcNow).IsExceeded;
    }
}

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
    /// <summary>Updates a limit of the active space.</summary>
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
            .FirstOrDefaultAsync(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId, cancellationToken);
        if (limit is null)
        {
            return Error.NotFound("Consumption limit could not be found");
        }

        // A limit keeps the room it has, even if none of the meters is in there anymore.
        var room = new LimitRoom(limit.Room);
        if (!string.Equals(request.Room?.Trim(), limit.Room, StringComparison.OrdinalIgnoreCase))
        {
            var resolved = await LimitRoom.ResolveAsync(dbContext, limit.SpaceId, limit.ResourceId, request.Room, cancellationToken);
            if (resolved.IsError)
            {
                return resolved.Error;
            }

            room = resolved.Value;
        }

        var conflict = await dbContext.Limits.AnyAsync(
            item => item.Id != id
                    && item.SpaceId == currentUser.ActiveSpaceId
                    && item.ResourceId == limit.ResourceId
                    && item.Period == request.Period
                    && item.Room == room.Name,
            cancellationToken);
        if (conflict)
        {
            return Error.Conflict("A consumption limit already exists for this resource, room and period");
        }

        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        var consumptions = await dbContext.Consumptions
            .Include(item => item.Meter)
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId
                           && item.ResourceId == limit.ResourceId)
            .AsNoTracking()
            .ToListAsync(cancellationToken);
        var wasReached = limit.Active && limit.Period == request.Period && limit.Room == room.Name
                         && LimitEvaluation.ToResponse(limit, consumptions, utcNow).IsExceeded;

        limit.Update(new LimitSettings(
            request.Name.Trim(),
            request.Description?.Trim(),
            request.Limit,
            request.Period,
            request.Active,
            room.Name));
        limit.RecordOccurrence(wasReached, LimitEvaluation.ToResponse(limit, consumptions, utcNow).IsExceeded, utcNow);
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            var duplicateExists = await dbContext.Limits
                .AsNoTracking()
                .AnyAsync(
                    item => item.Id != id
                            && item.SpaceId == currentUser.ActiveSpaceId
                            && item.ResourceId == limit.ResourceId
                            && item.Period == request.Period
                            && item.Room == room.Name,
                    cancellationToken);
            if (!duplicateExists)
            {
                throw;
            }

            return Error.Conflict("A consumption limit already exists for this resource, room and period");
        }

        return LimitEvaluation.ToResponse(limit, consumptions, utcNow);
    }
}
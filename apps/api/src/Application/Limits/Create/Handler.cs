using Kijk.Application.Limits.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Resources;
using Kijk.Domain.Entities;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Limits.Create;

/// <summary>
/// Creates consumption limits for the active space.
/// </summary>
public sealed class CreateHandler(
    IAppDbContext dbContext,
    CurrentUser currentUser,
    TimeProvider timeProvider,
    ILogger<CreateHandler> logger)
{
    /// <summary>Creates the limit of a resource and those of its rooms.</summary>
    /// <param name="request">The limit data.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The created limit with its current evaluation.</returns>
    public async Task<Result<LimitResponse>> HandleAsync(CreateLimitRequest request, CancellationToken cancellationToken)
    {
        var space = await dbContext.Spaces
            .FirstOrDefaultAsync(item => item.Id == currentUser.ActiveSpaceId, cancellationToken);
        var user = await dbContext.Users.FirstOrDefaultAsync(item => item.Id == currentUser.Id, cancellationToken);
        if (space is null || user is null)
        {
            logger.LogWarning("Active space or user could not be resolved for user {UserId}", currentUser.Id);
            return Error.NotFound("Active space could not be found");
        }

        var resource = await dbContext.GetUserAvailableResources(currentUser)
            .Include(item => item.Unit)
            .FirstOrDefaultAsync(item => item.Id == request.ResourceId, cancellationToken);
        if (resource is null)
        {
            return Error.NotFound("Resource is not available in the active space");
        }

        var rooms = await RoomLimits.ResolveAsync(dbContext, space.Id, resource.Id, request.Rooms, [], cancellationToken);
        if (rooms.IsError)
        {
            return rooms.Error;
        }

        // The limit of the resource stands for the limits of its rooms, too.
        var exists = await dbContext.Limits.AnyAsync(
            item => item.SpaceId == space.Id && item.ResourceId == resource.Id && item.Period == request.Period,
            cancellationToken);
        if (exists)
        {
            return Error.Conflict("A consumption limit already exists for this resource and period");
        }

        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        var settings = new LimitSettings(
            request.Name.Trim(),
            request.Description?.Trim(),
            request.Limit,
            request.Period,
            request.Active);
        var limit = Limit.Create(settings, resource, user, space);
        var roomLimits = rooms.Value
            .Select(item => Limit.Create(settings with { Threshold = item.Limit, Room = item.Room }, resource, user, space))
            .ToList();

        var consumptions = await dbContext.Consumptions
            .Include(item => item.Meter)
            .Where(item => item.SpaceId == space.Id
                           && item.ResourceId == resource.Id)
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        foreach (var item in roomLimits.Prepend(limit))
        {
            item.RecordOccurrence(false, LimitEvaluation.Evaluate(item, consumptions, utcNow).IsExceeded, utcNow);
            dbContext.Limits.Add(item);
        }

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            var duplicateExists = await dbContext.Limits
                .AsNoTracking()
                .AnyAsync(
                    item => item.SpaceId == space.Id
                            && item.ResourceId == resource.Id
                            && item.Period == request.Period,
                    cancellationToken);
            if (!duplicateExists)
            {
                throw;
            }

            return Error.Conflict("A consumption limit already exists for this resource and period");
        }

        return LimitEvaluation.ToResponse(limit, roomLimits, consumptions, utcNow);
    }
}
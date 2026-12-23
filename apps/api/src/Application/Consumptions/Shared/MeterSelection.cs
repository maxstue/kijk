using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.Shared;

/// <summary>Finds the meter a new or moved consumption belongs to.</summary>
internal static class MeterSelection
{
    /// <summary>
    /// Returns the requested active meter. Without a request it is the only active meter of the resource; the first
    /// entry of a resource creates it. Nothing is guessed when there are several.
    /// </summary>
    /// <param name="dbContext">The database context.</param>
    /// <param name="spaceId">The space.</param>
    /// <param name="resourceId">A resource that is available in the space.</param>
    /// <param name="meterId">The requested meter, if any.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>The tracked meter with its space and resource, or the reason why there is none.</returns>
    internal static async Task<Result<Meter>> SelectAsync(
        IAppDbContext dbContext,
        Guid spaceId,
        Guid resourceId,
        Guid? meterId,
        CancellationToken cancellationToken)
    {
        var meters = await LoadAsync(dbContext, spaceId, resourceId, cancellationToken);
        if (meterId is not null)
        {
            var meter = meters.Find(item => item.Id == meterId);
            return meter switch
            {
                null => Error.NotFound("Meter is not available for this resource"),
                { IsArchived: true } => Error.Conflict("The meter is archived and takes no new entries"),
                _ => meter
            };
        }

        if (meters.Count == 0)
        {
            // A parallel first entry may create the same meter; both then use it.
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                 INSERT INTO meters (id, space_id, resource_id, is_archived)
                 VALUES ({Guid.CreateVersion7()}, {spaceId}, {resourceId}, false)
                 ON CONFLICT (space_id, resource_id, room, name) DO NOTHING
                 """,
                cancellationToken);
            meters = await LoadAsync(dbContext, spaceId, resourceId, cancellationToken);
        }

        var active = meters.Where(item => !item.IsArchived).ToList();
        return active.Count switch
        {
            1 => active[0],
            0 => Error.Conflict("All meters of this resource are archived"),
            _ => Error.Validation("The resource has several meters; choose one")
        };
    }

    private static Task<List<Meter>> LoadAsync(IAppDbContext dbContext, Guid spaceId, Guid resourceId, CancellationToken cancellationToken) =>
        dbContext.Meters
            .Include(item => item.Space)
            .Include(item => item.Resource.Unit)
            .Where(item => item.SpaceId == spaceId && item.ResourceId == resourceId)
            .ToListAsync(cancellationToken);
}
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.Shared;

/// <summary>Finds the meter a new or moved consumption belongs to.</summary>
internal static class MeterSelection
{
    /// <summary>The reason why an archived meter is rejected.</summary>
    internal static readonly Error Archived = Error.Conflict("The meter is archived and takes no new entries");

    /// <summary>
    /// Returns the requested active meter. Without a request it is the only active meter of the resource; the first
    /// entry of a resource adds an unnamed one, which is saved together with the entry. Nothing is guessed when there
    /// are several.
    /// </summary>
    /// <param name="dbContext">The database context.</param>
    /// <param name="space">The tracked space.</param>
    /// <param name="resource">The tracked resource, which must be available in the space.</param>
    /// <param name="meterId">The requested meter, if any.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>The meter, or the reason why there is none.</returns>
    internal static async Task<Result<Meter>> SelectAsync(
        IAppDbContext dbContext,
        Space space,
        Resource resource,
        Guid? meterId,
        CancellationToken cancellationToken)
    {
        var meters = await dbContext.Meters
            .Where(item => item.SpaceId == space.Id && item.ResourceId == resource.Id)
            .ToListAsync(cancellationToken);
        if (meterId is not null)
        {
            return meters.Find(item => item.Id == meterId) switch
            {
                null => Error.NotFound("Meter is not available for this resource"),
                { IsArchived: true } => Archived,
                var meter => meter
            };
        }

        if (meters.Count == 0)
        {
            return AddUnnamed(dbContext, space, resource);
        }

        var active = meters.Where(item => !item.IsArchived).ToList();
        return active.Count switch
        {
            1 => active[0],
            0 => Error.Conflict("All meters of this resource are archived"),
            _ => Error.Validation("The resource has several meters; choose one")
        };
    }

    /// <summary>Adds the meter for the first entry of a resource; it is saved together with the entry.</summary>
    /// <param name="dbContext">The database context.</param>
    /// <param name="space">The tracked space.</param>
    /// <param name="resource">The tracked resource, which has no meter yet.</param>
    /// <returns>The meter without name and room.</returns>
    internal static Meter AddUnnamed(IAppDbContext dbContext, Space space, Resource resource) =>
        dbContext.Meters.Add(Meter.Create(space, resource)).Entity;
}
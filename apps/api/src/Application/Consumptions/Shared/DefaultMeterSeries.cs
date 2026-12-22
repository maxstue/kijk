using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;

namespace Kijk.Application.Consumptions.Shared;

/// <summary>Finds the meter series for entries that name none.</summary>
internal static class DefaultMeterSeries
{
    /// <summary>
    /// Returns the default series of each resource with its residence and creates missing ones. Creating ignores a
    /// series that a parallel request created first, so both requests use the same one.
    /// </summary>
    /// <param name="dbContext">The database context.</param>
    /// <param name="spaceId">The space.</param>
    /// <param name="resourceIds">Resources that are available in the space.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>The tracked series by resource id.</returns>
    internal static async Task<Dictionary<Guid, MeterSeries>> GetOrCreateAsync(
        IAppDbContext dbContext,
        Guid spaceId,
        IReadOnlyCollection<Guid> resourceIds,
        CancellationToken cancellationToken)
    {
        var series = await LoadAsync(dbContext, spaceId, resourceIds, cancellationToken);
        var missing = resourceIds.Except(series.Keys).ToList();
        if (missing.Count == 0)
        {
            return series;
        }

        foreach (var resourceId in missing)
        {
            await dbContext.Database.ExecuteSqlInterpolatedAsync(
                $"""
                 INSERT INTO meter_series (id, space_id, resource_id, is_default)
                 VALUES ({Guid.CreateVersion7()}, {spaceId}, {resourceId}, true)
                 ON CONFLICT (space_id, resource_id) WHERE is_default DO NOTHING
                 """,
                cancellationToken);
        }

        return await LoadAsync(dbContext, spaceId, resourceIds, cancellationToken);
    }

    private static Task<Dictionary<Guid, MeterSeries>> LoadAsync(
        IAppDbContext dbContext,
        Guid spaceId,
        IReadOnlyCollection<Guid> resourceIds,
        CancellationToken cancellationToken) =>
        dbContext.MeterSeries
            .Include(item => item.Space)
            .Include(item => item.Resource.Unit)
            .Include(item => item.Residence)
            .Where(item => item.SpaceId == spaceId && item.IsDefault && resourceIds.Contains(item.ResourceId))
            .ToDictionaryAsync(item => item.ResourceId, cancellationToken);
}
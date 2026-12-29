using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Meters.Counts;

/// <summary>Handler for counting the active meters of each resource in the active space.</summary>
public class CountsHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>Counts the active meters per resource; resources without an active meter are left out.</summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The counts.</returns>
    public async Task<Result<List<MeterCountResponse>>> HandleAsync(CancellationToken cancellationToken) =>
        await dbContext.Meters
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId && !item.IsArchived)
            .GroupBy(item => item.ResourceId)
            .Select(group => new MeterCountResponse(group.Key, group.Count()))
            .ToListAsync(cancellationToken);
}
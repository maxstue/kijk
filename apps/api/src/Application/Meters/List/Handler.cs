using Kijk.Application.Meters.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Meters.List;

/// <summary>Handler for getting the meters of the active space.</summary>
public class ListHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>Gets all meters including archived ones, ordered by room and name.</summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The meters.</returns>
    public async Task<Result<List<MeterResponse>>> HandleAsync(CancellationToken cancellationToken) =>
        await dbContext.Meters
            .AsNoTracking()
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId)
            .OrderBy(item => item.Room)
            .ThenBy(item => item.Name)
            .ThenBy(item => item.Id)
            .ToResponse()
            .ToListAsync(cancellationToken);
}
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Meters.Shared;

/// <summary>Checks shared by the meter handlers.</summary>
internal static class MeterHelpers
{
    /// <summary>Checks that no other meter of the same resource has the same name and room, ignoring case.</summary>
    /// <param name="dbContext">The database context.</param>
    /// <param name="meter">The new or changed meter.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>A conflict, or <see langword="null" /> when the combination is free.</returns>
    internal static async Task<Error?> FindConflictAsync(IAppDbContext dbContext, Meter meter, CancellationToken cancellationToken) =>
        await dbContext.Meters.AnyAsync(
            item => item.Id != meter.Id
                    && item.SpaceId == meter.SpaceId
                    && item.ResourceId == meter.ResourceId
                    && item.Name == meter.Name
                    && item.Room == meter.Room,
            cancellationToken)
            ? Error.Conflict("A meter with this name and room already exists for the resource")
            : null;
}
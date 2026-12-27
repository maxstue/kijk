using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Limits.Shared;

/// <summary>The room a limit covers.</summary>
/// <param name="Name">The room as written on the meters, or <see langword="null" /> for the whole resource.</param>
internal sealed record LimitRoom(string? Name)
{
    /// <summary>Finds the room among the meters of the resource, so a typo does not create a limit that never applies.</summary>
    internal static async Task<Result<LimitRoom>> ResolveAsync(
        IAppDbContext dbContext,
        Guid spaceId,
        Guid resourceId,
        string? room,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(room))
        {
            return new LimitRoom(Name: null);
        }

        var name = room.Trim();
        var existing = await dbContext.Meters
            .Where(item => item.SpaceId == spaceId && item.ResourceId == resourceId && item.Room == name)
            .Select(item => item.Room)
            .FirstOrDefaultAsync(cancellationToken);
        return existing is null
            ? Error.Validation($"The resource has no meter in room '{name}'")
            : new LimitRoom(existing);
    }
}
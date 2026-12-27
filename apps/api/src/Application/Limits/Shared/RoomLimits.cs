using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Limits.Shared;

/// <summary>The limit of a single room within the limit of a resource.</summary>
/// <param name="Room">The room as written on the meters of the resource.</param>
/// <param name="Limit">The amount that the meters in the room should not exceed within the period.</param>
public sealed record RoomLimitRequest(string Room, decimal Limit);

/// <summary>Limits of rooms are stored like the limit of their resource, with the same resource and period and a room.</summary>
internal static class RoomLimits
{
    /// <summary>Filters the room limits that belong to a limit of a resource.</summary>
    internal static IQueryable<Limit> RoomsOf(this IQueryable<Limit> limits, Limit limit) =>
        limits.Where(item => item.SpaceId == limit.SpaceId
                             && item.ResourceId == limit.ResourceId
                             && item.Period == limit.Period
                             && item.Room != null);

    /// <summary>
    /// Finds the rooms among the meters of the resource, so a typo does not create a limit that never applies.
    /// </summary>
    /// <param name="dbContext">The database.</param>
    /// <param name="spaceId">The space of the meters.</param>
    /// <param name="resourceId">The resource of the meters.</param>
    /// <param name="requests">The requested room limits.</param>
    /// <param name="savedRooms">Rooms that already have a limit and keep it even if none of the meters is in there anymore.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The room limits with the rooms as they are saved, or a validation error for an unknown room.</returns>
    internal static async Task<Result<List<RoomLimitRequest>>> ResolveAsync(
        IAppDbContext dbContext,
        Guid spaceId,
        Guid resourceId,
        IReadOnlyList<RoomLimitRequest>? requests,
        IEnumerable<string> savedRooms,
        CancellationToken cancellationToken)
    {
        if (requests is null or [])
        {
            return new List<RoomLimitRequest>();
        }

        var meterRooms = await dbContext.Meters
            .Where(item => item.SpaceId == spaceId && item.ResourceId == resourceId && item.Room != null)
            .Select(item => item.Room!)
            .ToListAsync(cancellationToken);
        var rooms = savedRooms.Concat(meterRooms).ToList();
        var result = new List<RoomLimitRequest>();
        foreach (var request in requests)
        {
            var name = request.Room.Trim();
            var room = rooms.Find(item => string.Equals(item, name, StringComparison.OrdinalIgnoreCase));
            if (room is null)
            {
                return Error.Validation($"The resource has no meter in room '{name}'");
            }

            result.Add(request with { Room = room });
        }

        return result;
    }

    /// <summary>Requires every room to have a name, a positive limit and no second limit.</summary>
    internal static void MustBeValidRoomLimits<T>(this IRuleBuilderInitial<T, IReadOnlyList<RoomLimitRequest>?> rule) =>
        rule
            .Must(rooms => rooms is null || rooms.All(item =>
                !string.IsNullOrWhiteSpace(item.Room) && item.Room.Length <= Meter.RoomMaximumLength && item.Limit > 0))
            .WithMessage("Every room needs a name and a limit greater than zero")
            .WithErrorCode(ErrorCodes.ValidationError)
            .Must(rooms => rooms is null
                || rooms.DistinctBy(item => item.Room?.Trim(), StringComparer.OrdinalIgnoreCase).Count() == rooms.Count)
            .WithMessage("Every room can only have one limit")
            .WithErrorCode(ErrorCodes.ValidationError);
}

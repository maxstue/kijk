using Kijk.Application.Limits.Shared;
using Kijk.Shared;

namespace Kijk.Application.Limits.Create;

/// <summary>
/// Request for creating a consumption limit.
/// </summary>
/// <param name="Name">The display name.</param>
/// <param name="Description">An optional description.</param>
/// <param name="Limit">The amount that all meters of the resource together should not exceed within the period.</param>
/// <param name="Period">The recurring calendar period.</param>
/// <param name="Active">Whether the limit is part of the warnings.</param>
/// <param name="ResourceId">The limited resource.</param>
/// <param name="Rooms">The rooms with a limit of their own.</param>
public sealed record CreateLimitRequest(
    string Name,
    string? Description,
    decimal Limit,
    Period Period,
    bool Active,
    Guid ResourceId,
    IReadOnlyList<RoomLimitRequest>? Rooms = null);
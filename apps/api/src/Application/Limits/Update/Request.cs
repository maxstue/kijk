using Kijk.Application.Limits.Shared;
using Kijk.Shared;

namespace Kijk.Application.Limits.Update;

/// <summary>
/// Request for replacing the editable properties of a consumption limit.
/// </summary>
/// <param name="Name">The display name.</param>
/// <param name="Description">An optional description.</param>
/// <param name="Limit">The amount that all meters of the resource together should not exceed within the period.</param>
/// <param name="Period">The recurring calendar period.</param>
/// <param name="Active">Whether the limit is part of the warnings.</param>
/// <param name="Rooms">The rooms with a limit of their own; existing ones that are missing here lose theirs.</param>
public sealed record UpdateLimitRequest(
    string Name,
    string? Description,
    decimal Limit,
    Period Period,
    bool Active,
    IReadOnlyList<RoomLimitRequest>? Rooms = null);
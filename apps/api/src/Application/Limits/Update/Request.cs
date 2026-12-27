using Kijk.Shared;

namespace Kijk.Application.Limits.Update;

/// <summary>
/// Request for replacing the editable properties of a consumption limit.
/// </summary>
/// <param name="Name">The display name.</param>
/// <param name="Description">An optional description.</param>
/// <param name="Limit">The amount that should not be exceeded within the period.</param>
/// <param name="Period">The recurring calendar period.</param>
/// <param name="Active">Whether the limit is part of the warnings.</param>
/// <param name="Room">The room whose meters the limit covers; all meters of the resource when omitted.</param>
public sealed record UpdateLimitRequest(
    string Name,
    string? Description,
    decimal Limit,
    Period Period,
    bool Active,
    string? Room = null);
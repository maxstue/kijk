using Kijk.Shared;

namespace Kijk.Application.Limits.Shared;

/// <summary>
/// The consumption limit of a resource and the limits of its rooms, together with their current evaluation data.
/// </summary>
public sealed record LimitResponse(
    Guid Id,
    string Name,
    string? Description,
    decimal Limit,
    Period Period,
    bool Active,
    LimitResourceResponse Resource,
    decimal ActualValue,
    decimal RemainingValue,
    decimal UtilizationPercentage,
    bool IsExceeded,
    DateTime PeriodStart,
    DateTime PeriodEnd,
    DateTime? LastOccurrence,
    IReadOnlyList<LimitPeriodResponse> History,
    IReadOnlyList<LimitRoomResponse> Rooms);

/// <summary>
/// The limit of a single room, evaluated for the period of the limit it belongs to. It covers only the meters in the room.
/// </summary>
public sealed record LimitRoomResponse(
    string Room,
    decimal Limit,
    decimal ActualValue,
    decimal RemainingValue,
    decimal UtilizationPercentage,
    bool IsExceeded,
    DateTime? LastOccurrence,
    IReadOnlyList<LimitPeriodResponse> History);

/// <summary>
/// A recorded calendar period evaluated against the limit's current threshold and period settings.
/// Periods without readings and future periods are omitted; the current period is provisional.
/// </summary>
/// <param name="PeriodStart">The inclusive UTC calendar period start.</param>
/// <param name="PeriodEnd">The exclusive UTC calendar period end.</param>
/// <param name="ActualValue">The total normalized consumption recorded in the period.</param>
/// <param name="IsExceeded">Whether the consumption reached or exceeded the current threshold.</param>
/// <param name="IsComplete">Whether the calendar period has ended.</param>
public sealed record LimitPeriodResponse(
    DateTime PeriodStart,
    DateTime PeriodEnd,
    decimal ActualValue,
    bool IsExceeded,
    bool IsComplete);

/// <summary>
/// An active limit that a change of the consumptions made reached.
/// </summary>
/// <param name="Id">The limit id.</param>
/// <param name="Name">The name of the limit; the limit of a room has the one of the limit it belongs to.</param>
/// <param name="Room">The room that the limit covers, or <see langword="null" /> for the whole resource.</param>
/// <param name="Unit">The unit symbol of the values.</param>
/// <param name="Limit">The threshold.</param>
/// <param name="ActualValue">The total normalized consumption of the period after the change.</param>
/// <param name="Period">The recurring calendar period.</param>
/// <param name="PeriodStart">The inclusive UTC start of the period in which the limit was reached.</param>
public sealed record ReachedLimitResponse(
    Guid Id,
    string Name,
    string? Room,
    string Unit,
    decimal Limit,
    decimal ActualValue,
    Period Period,
    DateTime PeriodStart);

/// <summary>
/// The resource governed by a consumption limit.
/// </summary>
public sealed record LimitResourceResponse(Guid Id, string Name, string Unit, string Color);

/// <summary>The limit of a single room within the limit of a resource.</summary>
/// <param name="Room">The room as written on the meters of the resource.</param>
/// <param name="Limit">The amount that the meters in the room should not exceed within the period.</param>
public sealed record RoomLimitRequest(string Room, decimal Limit);
using Kijk.Application.Consumptions.Shared;

namespace Kijk.Application.Costs.Shared;

/// <summary>What the space paid for a resource in one or more whole months.</summary>
/// <param name="Id">The cost id.</param>
/// <param name="Resource">The paid resource.</param>
/// <param name="FirstMonth">The first day of the first month.</param>
/// <param name="LastMonth">The first day of the last month.</param>
/// <param name="Amount">The paid amount in EUR.</param>
/// <param name="Note">An optional note.</param>
/// <param name="Consumption">
/// The consumption of the resource in these months, in its unit; <see langword="null" /> until the entries cover the whole
/// period, because an average price of the bill would be too high.
/// </param>
public sealed record CostResponse(
    Guid Id,
    ConsumptionResourceResponse Resource,
    DateOnly FirstMonth,
    DateOnly LastMonth,
    decimal Amount,
    string? Note,
    decimal? Consumption);
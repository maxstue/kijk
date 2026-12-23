using Kijk.Application.Costs.Shared;

namespace Kijk.Application.Costs.Create;

/// <summary>The data of a new cost.</summary>
/// <param name="ResourceId">The paid resource.</param>
/// <param name="FirstMonth">A day in the first month.</param>
/// <param name="LastMonth">A day in the last month; the same month as <paramref name="FirstMonth" /> for a monthly bill.</param>
/// <param name="Amount">The paid amount in EUR.</param>
/// <param name="Note">An optional note.</param>
public sealed record CreateCostRequest(Guid ResourceId, DateOnly FirstMonth, DateOnly LastMonth, decimal Amount, string? Note) : ICostValues;
using Kijk.Application.Costs.Shared;

namespace Kijk.Application.Costs.Update;

/// <summary>The new values of a cost. Its resource never changes.</summary>
/// <param name="FirstMonth">A day in the first month.</param>
/// <param name="LastMonth">A day in the last month.</param>
/// <param name="Amount">The paid amount in EUR.</param>
/// <param name="Note">An optional note.</param>
public sealed record UpdateCostRequest(DateOnly FirstMonth, DateOnly LastMonth, decimal Amount, string? Note) : ICostValues;
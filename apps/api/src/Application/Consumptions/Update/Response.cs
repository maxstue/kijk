using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Limits.Shared;

namespace Kijk.Application.Consumptions.Update;

/// <summary>An updated consumption entry.</summary>
/// <param name="Entry">The entry after the change.</param>
/// <param name="ReachedLimits">The active limits that the change made reached.</param>
public sealed record UpdateConsumptionResponse(ConsumptionResponse Entry, IReadOnlyList<ReachedLimitResponse> ReachedLimits);
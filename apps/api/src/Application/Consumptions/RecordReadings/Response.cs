using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Limits.Shared;

namespace Kijk.Application.Consumptions.RecordReadings;

/// <summary>The recorded readings.</summary>
/// <param name="Entries">The created entries.</param>
/// <param name="ReachedLimits">The active limits that the entries made reached.</param>
public sealed record RecordReadingsResponse(IReadOnlyList<ConsumptionResponse> Entries, IReadOnlyList<ReachedLimitResponse> ReachedLimits);
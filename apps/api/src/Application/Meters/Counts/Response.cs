namespace Kijk.Application.Meters.Counts;

/// <summary>How many active meters measure a resource in the space.</summary>
/// <param name="ResourceId">The measured resource.</param>
/// <param name="ActiveCount">The number of meters that are not archived; at least one.</param>
public record MeterCountResponse(Guid ResourceId, int ActiveCount);
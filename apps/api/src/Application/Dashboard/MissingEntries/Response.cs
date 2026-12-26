namespace Kijk.Application.Dashboard.MissingEntries;

/// <summary>The meters without an entry for the last month.</summary>
/// <param name="Year">The year of the last month.</param>
/// <param name="Month">The last month from 1 to 12.</param>
/// <param name="Meters">The meters whose entry is overdue, ordered by resource; empty when nothing is missing.</param>
public sealed record MissingEntriesResponse(int Year, int Month, IReadOnlyList<MissingMeterResponse> Meters);

/// <summary>A meter whose entry is overdue.</summary>
/// <param name="Id">The meter id.</param>
/// <param name="ResourceName">The name of the measured resource.</param>
public sealed record MissingMeterResponse(Guid Id, string ResourceName);
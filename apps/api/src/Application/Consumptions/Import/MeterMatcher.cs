using Kijk.Application.Consumptions.Shared;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.Import;

/// <summary>
/// Finds the meter of an imported row by name and room. Unknown meters are rejected instead of created, so a typo does
/// not add one.
/// </summary>
public static class MeterMatcher
{
    /// <summary>
    /// Matches a meter case-insensitively. A file with meter columns can name a meter exactly, where a blank cell means
    /// no name or no room, as in the export. Otherwise, the given values must leave a single active meter.
    /// </summary>
    /// <param name="meters">The meters of the row's resource, including archived ones.</param>
    /// <param name="row">The row to match.</param>
    /// <param name="hasMeterColumns">Whether the file has a meter or room column.</param>
    /// <returns>The meter, which can be archived, or a validation error that explains why there is none.</returns>
    public static Result<Meter> Match(IReadOnlyCollection<Meter> meters, ConsumptionCsvRow row, bool hasMeterColumns)
    {
        if (hasMeterColumns && meters.FirstOrDefault(item => IsSame(item.Name, row.Meter) && IsSame(item.Room, row.Room)) is { } exact)
        {
            return exact;
        }

        var matches = meters
            .Where(item => row.Meter is null || IsSame(item.Name, row.Meter))
            .Where(item => row.Room is null || IsSame(item.Room, row.Room))
            .ToList();
        var active = matches.Where(item => !item.IsArchived).ToList();
        var candidates = active.Count > 0 ? active : matches;

        return candidates.Count switch
        {
            1 => candidates[0],
            0 => Error.Validation($"{Describe(row)} does not exist for resource '{row.Resource}'; add it to the resource first"),
            _ => Error.Validation($"Resource '{row.Resource}' has several matching meters; fill in the columns {ConsumptionCsvColumns.Meter} and {ConsumptionCsvColumns.Room}")
        };
    }

    private static bool IsSame(string? left, string? right) => string.Equals(left, right, StringComparison.OrdinalIgnoreCase);

    private static string Describe(ConsumptionCsvRow row) => (row.Meter, row.Room) switch
    {
        ({ } name, { } room) => $"Meter '{name}' in room '{room}'",
        ({ } name, null) => $"Meter '{name}'",
        _ => $"A meter in room '{row.Room}'"
    };
}
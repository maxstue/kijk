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
    /// <param name="meters">The meters of the space, including archived ones.</param>
    /// <param name="resource">The resource of the row.</param>
    /// <param name="name">The meter name of the row, if any.</param>
    /// <param name="room">The room of the row, if any.</param>
    /// <param name="hasMeterColumns">Whether the file has a meter or room column.</param>
    /// <returns>The meter, which can be archived, or a validation error that explains why there is none.</returns>
    public static Result<Meter> Match(IEnumerable<Meter> meters, Resource resource, string? name, string? room, bool hasMeterColumns)
    {
        var resourceMeters = meters.Where(item => item.ResourceId == resource.Id).ToList();
        if (hasMeterColumns && resourceMeters.FirstOrDefault(item => IsSame(item.Name, name) && IsSame(item.Room, room)) is { } exact)
        {
            return exact;
        }

        var matches = resourceMeters
            .Where(item => name is null || IsSame(item.Name, name))
            .Where(item => room is null || IsSame(item.Room, room))
            .ToList();
        var active = matches.Where(item => !item.IsArchived).ToList();
        var candidates = active.Count > 0 ? active : matches;

        return candidates.Count switch
        {
            1 => candidates[0],
            0 => Error.Validation($"{Describe(name, room)} does not exist for resource '{resource.Name}'; add it to the resource first"),
            _ => Error.Validation($"Resource '{resource.Name}' has several matching meters; fill in the columns {ConsumptionCsvColumns.Meter} and {ConsumptionCsvColumns.Room}")
        };
    }

    private static bool IsSame(string? left, string? right) => string.Equals(left, right, StringComparison.OrdinalIgnoreCase);

    private static string Describe(string? name, string? room) => (name, room) switch
    {
        (not null, not null) => $"Meter '{name}' in room '{room}'",
        (not null, null) => $"Meter '{name}'",
        _ => $"A meter in room '{room}'"
    };
}
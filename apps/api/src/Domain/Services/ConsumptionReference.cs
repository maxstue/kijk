using Kijk.Domain.Entities;

namespace Kijk.Domain.Services;

/// <summary>
/// Finds what a new or edited entry is compared with in the timeline of its meter.
/// </summary>
public static class ConsumptionReference
{
    // Shorter periods count as a week, because whole units say little about a few days.
    private const int MinimumPeriodDays = 7;
    private const int MinimumComparedEntries = 3;
    private const int UnusualFactor = 2;

    /// <summary>
    /// Finds the meter reading before an entry on <paramref name="date" />. A new entry follows all others of its day; an
    /// edited one keeps its creation time, so on the same day only the entries created before it come first.
    /// </summary>
    /// <param name="timeline">The complete timeline of one meter.</param>
    /// <param name="date">The day of the entry.</param>
    /// <param name="edited">The edited entry, or <see langword="null" /> for a new one.</param>
    /// <returns>The reading, or <see langword="null" /> when the entry is the starting point.</returns>
    public static PreviousReading? FindPreviousReading(IEnumerable<Consumption> timeline, DateTime date, Consumption? edited = null)
    {
        var earlier = ConsumptionTimelineCalculator.OrderTimeline(timeline)
            .Where(item => item.Id != edited?.Id)
            .Where(item => item.Date < date || item.Date == date && (edited is null || IsCreatedBefore(item, edited)))
            .ToList();
        if (earlier.Count == 0)
        {
            return null;
        }

        var last = earlier[^1];
        var reading = ConsumptionTimelineCalculator.CalculateMeterReadings(earlier)[last.Id];
        return reading is null ? null : new PreviousReading(reading.Value, last.Date);
    }

    /// <summary>
    /// Estimates the highest consumption to expect until <paramref name="date" /> from the highest daily consumption of the
    /// meter so far, so skipped months and seasons do not count as unusual.
    /// </summary>
    /// <param name="timeline">The complete timeline of one meter.</param>
    /// <param name="date">The day of the entry.</param>
    /// <param name="edited">The edited entry, which is not compared with itself, or <see langword="null" /> for a new one.</param>
    /// <returns>The estimate, or <see langword="null" /> when there are too few entries to compare with.</returns>
    public static ExpectedMaximum? EstimateMaximum(IEnumerable<Consumption> timeline, DateTime date, Consumption? edited = null)
    {
        var entries = ConsumptionTimelineCalculator.OrderTimeline(timeline).ToList();
        // Entries of the same day, such as the readings of a replaced meter, do not cover a period.
        var previous = entries.FindLast(item => item.Id != edited?.Id && item.Date < date);
        if (previous is null)
        {
            return null;
        }

        var dailyAmounts = entries
            .Zip(entries.Skip(1), (older, item) => (Entry: item, (item.Date - older.Date).Days))
            .Where(period => period.Entry.Id != edited?.Id && period.Days > 0 && period.Entry.CalculatedConsumption > 0)
            .Select(period => period.Entry.CalculatedConsumption / Math.Max(period.Days, MinimumPeriodDays))
            .ToList();
        if (dailyAmounts.Count < MinimumComparedEntries)
        {
            return null;
        }

        var days = Math.Max((date - previous.Date).Days, MinimumPeriodDays);
        var amount = dailyAmounts.Max() * days;
        return new ExpectedMaximum(amount, days, amount * UnusualFactor);
    }

    private static bool IsCreatedBefore(Consumption item, Consumption other) =>
        (item.CreatedAt, item.Id).CompareTo((other.CreatedAt, other.Id)) < 0;
}

/// <summary>The meter reading before an entry.</summary>
/// <param name="Value">The effective meter reading.</param>
/// <param name="Date">The UTC calendar day of the entry it results from.</param>
public sealed record PreviousReading(decimal Value, DateTime Date);

/// <summary>The highest consumption to expect for the period of an entry.</summary>
/// <param name="Amount">The highest amount to expect.</param>
/// <param name="Days">The length of the period in days.</param>
/// <param name="UnusualAbove">The amount above which an entry is probably a typing error.</param>
public sealed record ExpectedMaximum(decimal Amount, int Days, decimal UnusualAbove);
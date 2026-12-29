using Kijk.Domain.Entities;

namespace Kijk.Domain.Services;

/// <summary>
/// Calculates the average consumption per day, which stays comparable when months differ in length or readings are taken on
/// different days.
/// </summary>
public static class DailyAverage
{
    // Enough to compare small amounts, such as a few liters of water in cubic meters.
    private const int Decimals = 4;

    /// <summary>
    /// Averages the consumption of the entries in a month over the days since the entry before them. The meters are averaged
    /// on their own and added up, because each has its own reading days. Like in
    /// the total of a month, a meter without a known period in the month is left out.
    /// </summary>
    /// <param name="consumptions">The complete timelines of the meters of one resource.</param>
    /// <param name="month">The first day of the month.</param>
    /// <returns>The consumption per day, or <see langword="null" /> when no entry of the month covers a known period.</returns>
    public static decimal? Calculate(IEnumerable<Consumption> consumptions, DateTime month)
    {
        var averages = consumptions
            .GroupBy(item => item.MeterId)
            .Select(timeline => CalculateMeter(timeline, month, month.AddMonths(1)))
            .OfType<decimal>()
            .ToList();
        return averages.Count == 0 ? null : decimal.Round(averages.Sum(), Decimals, MidpointRounding.AwayFromZero);
    }

    /// <summary>Calculates the relative change of an average, such as 0.05 for 5% more than the reference.</summary>
    /// <param name="average">The average to compare.</param>
    /// <param name="reference">The average to compare it with.</param>
    /// <returns>The change, or <see langword="null" /> when an average is unknown or the reference is not positive.</returns>
    public static decimal? CalculateChange(decimal? average, decimal? reference)
        => average is { } current && reference is > 0m and { } previous
            ? decimal.Round(current / previous - 1m, Decimals, MidpointRounding.AwayFromZero)
            : null;

    private static decimal? CalculateMeter(IEnumerable<Consumption> timeline, DateTime start, DateTime end)
    {
        var entries = ConsumptionTimelineCalculator.OrderTimeline(timeline).ToList();
        var meterReadings = ConsumptionTimelineCalculator.CalculateMeterReadings(entries);
        var periods = entries
            .Zip(entries.Skip(1), (previous, entry) => (Previous: previous, Entry: entry))
            .Where(period => period.Entry.Date >= start && period.Entry.Date < end)
            // The consumption before the first reading of a meter segment is unknown, so its days do not count either.
            .Where(period => period.Entry.ValueType == ConsumptionValueType.Relative
                || !period.Entry.StartsNewMeterSegment && meterReadings[period.Previous.Id] is not null)
            .ToList();
        var days = periods.Sum(period => (period.Entry.Date - period.Previous.Date).Days);
        return days == 0 ? null : periods.Sum(period => period.Entry.CalculatedConsumption) / days;
    }
}
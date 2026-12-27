using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Domain.Services;

/// <summary>
/// Calculates normalized consumption values within the timeline of one meter.
/// </summary>
public static class ConsumptionTimelineCalculator
{
    /// <summary>
    /// Calculates the effective meter reading after every entry in the timeline of one meter.
    /// </summary>
    /// <param name="consumptions">The complete timeline of one meter.</param>
    /// <returns>A meter reading for each entry, or <see langword="null"/> until an absolute baseline exists.</returns>
    public static IReadOnlyDictionary<Guid, decimal?> CalculateMeterReadings(IEnumerable<Consumption> consumptions)
    {
        decimal? meterReading = null;
        var readings = new Dictionary<Guid, decimal?>();

        foreach (var consumption in OrderTimeline(consumptions))
        {
            if (consumption.StartsNewMeterSegment)
            {
                meterReading = null;
            }

            meterReading = ApplyToMeterReading(meterReading, consumption);
            readings[consumption.Id] = meterReading;
        }

        return readings;
    }

    /// <summary>
    /// Recalculates every entry in chronological order.
    /// </summary>
    /// <param name="consumptions">The complete timeline of one meter.</param>
    /// <returns>A successful result, or a validation error for a decreasing absolute reading.</returns>
    public static Result<bool> Recalculate(IEnumerable<Consumption> consumptions)
    {
        if (RecalculateUntilInvalid(consumptions) is { } invalid)
        {
            return invalid.Error;
        }

        return true;
    }

    /// <summary>
    /// Recalculates every entry in chronological order and stops at the first decreasing absolute reading.
    /// </summary>
    /// <param name="consumptions">The complete timeline of one meter.</param>
    /// <returns>The entry with the decreasing reading, or <see langword="null"/> when the timeline is valid.</returns>
    public static InvalidReading? RecalculateUntilInvalid(IEnumerable<Consumption> consumptions)
    {
        decimal? meterReading = null;

        foreach (var consumption in OrderTimeline(consumptions))
        {
            if (consumption.StartsNewMeterSegment)
            {
                meterReading = null;
            }

            var calculation = CalculateConsumption(consumption, meterReading);
            if (calculation.IsError)
            {
                return new InvalidReading(consumption, calculation.Error);
            }

            consumption.CalculatedConsumption = calculation.Value;
            meterReading = ApplyToMeterReading(meterReading, consumption);
        }

        return null;
    }

    private static Result<decimal> CalculateConsumption(Consumption consumption, decimal? previousMeterReading)
    {
        if (consumption.ValueType == ConsumptionValueType.Relative)
        {
            return consumption.Value;
        }

        if (previousMeterReading is null)
        {
            return 0m;
        }

        var calculatedConsumption = consumption.Value - previousMeterReading.Value;
        return calculatedConsumption < 0
            ? Error.Validation(
                $"Absolute meter reading {consumption.Value} on {consumption.Date:yyyy-MM-dd} must not be lower than the previous calculated meter reading {previousMeterReading.Value}.")
            : calculatedConsumption;
    }

    private static decimal? ApplyToMeterReading(decimal? meterReading, Consumption consumption) =>
        consumption.ValueType switch
        {
            ConsumptionValueType.Absolute => consumption.Value,
            ConsumptionValueType.Relative when meterReading is not null => meterReading.Value + consumption.Value,
            ConsumptionValueType.Relative => null,
            _ => throw new ArgumentOutOfRangeException(nameof(consumption), consumption.ValueType, "Unsupported consumption value type")
        };

    /// <summary>Orders entries the way they are calculated: by day, then by creation.</summary>
    /// <param name="consumptions">The entries of one meter.</param>
    /// <returns>The entries, oldest first.</returns>
    public static IOrderedEnumerable<Consumption> OrderTimeline(IEnumerable<Consumption> consumptions) =>
        consumptions
            .OrderBy(item => item.Date)
            .ThenBy(item => item.CreatedAt)
            .ThenBy(item => item.Id);
}

/// <summary>
/// An absolute reading that is lower than the meter reading before it.
/// </summary>
/// <param name="Consumption">The entry with the decreasing reading.</param>
/// <param name="Error">The validation error that describes it.</param>
public sealed record InvalidReading(Consumption Consumption, Error Error);
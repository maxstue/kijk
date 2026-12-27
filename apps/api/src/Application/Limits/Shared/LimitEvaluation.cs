using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Limits.Shared;

/// <summary>
/// Evaluates consumption limits for the current calendar period.
/// </summary>
internal static class LimitEvaluation
{
    internal static (DateTime Start, DateTime End) GetPeriodRange(Period period, DateTime utcNow)
    {
        var start = period switch
        {
            Period.Month => new DateTime(utcNow.Year, utcNow.Month, 1, 0, 0, 0, DateTimeKind.Utc),
            Period.Quarter => new DateTime(utcNow.Year, (utcNow.Month - 1) / 3 * 3 + 1, 1, 0, 0, 0, DateTimeKind.Utc),
            Period.Year => new DateTime(utcNow.Year, 1, 1, 0, 0, 0, DateTimeKind.Utc),
            _ => throw new ArgumentOutOfRangeException(nameof(period), period, "Unsupported consumption limit period")
        };

        var end = period switch
        {
            Period.Month => start.AddMonths(1),
            Period.Quarter => start.AddMonths(3),
            Period.Year => start.AddYears(1),
            _ => throw new ArgumentOutOfRangeException(nameof(period), period, "Unsupported consumption limit period")
        };

        return (start, end);
    }

    /// <summary>Evaluates a limit; the consumptions need their meters, which decide about the room.</summary>
    internal static EvaluatedLimit Evaluate(Limit limit, IEnumerable<Consumption> consumptions, DateTime utcNow)
    {
        var (start, end) = GetPeriodRange(limit.Period, utcNow);
        var history = consumptions
            .Where(consumption => limit.Covers(consumption.ResourceId, consumption.Meter.Room) && consumption.Date < end)
            .GroupBy(consumption => GetPeriodRange(limit.Period, consumption.Date))
            .OrderByDescending(group => group.Key.Start)
            .Select(group =>
            {
                var value = group.Sum(consumption => consumption.CalculatedConsumption);
                return new LimitPeriodResponse(group.Key.Start, group.Key.End, value, value >= limit.Threshold, group.Key.End <= utcNow);
            })
            .ToList();
        var actualValue = history.FirstOrDefault(item => item.PeriodStart == start)?.ActualValue ?? 0m;
        var remainingValue = Math.Max(0, limit.Threshold - actualValue);
        var utilizationPercentage = limit.Threshold == 0 ? 0 : decimal.Round(actualValue / limit.Threshold * 100, 2);

        return new EvaluatedLimit(
            actualValue,
            remainingValue,
            utilizationPercentage,
            actualValue >= limit.Threshold,
            start,
            end,
            history);
    }

    /// <summary>Evaluates the limit of a resource together with the limits of its rooms.</summary>
    internal static LimitResponse ToResponse(
        Limit limit,
        IEnumerable<Limit> rooms,
        IReadOnlyCollection<Consumption> consumptions,
        DateTime utcNow)
    {
        var total = Evaluate(limit, consumptions, utcNow);

        return new LimitResponse(
            limit.Id,
            limit.Name,
            limit.Description,
            limit.Threshold,
            limit.Period,
            limit.Active,
            new LimitResourceResponse(limit.Resource.Id, limit.Resource.Name, limit.Resource.Unit.Symbol, limit.Resource.Color),
            total.ActualValue,
            total.RemainingValue,
            total.UtilizationPercentage,
            total.IsExceeded,
            total.PeriodStart,
            total.PeriodEnd,
            limit.LastOccurrence,
            total.History,
            rooms.OrderBy(item => item.Room, StringComparer.OrdinalIgnoreCase).Select(ToRoomResponse).ToList());

        LimitRoomResponse ToRoomResponse(Limit item)
        {
            var room = Evaluate(item, consumptions, utcNow);
            return new LimitRoomResponse(
                item.Room!,
                item.Threshold,
                room.ActualValue,
                room.RemainingValue,
                room.UtilizationPercentage,
                room.IsExceeded,
                item.LastOccurrence,
                room.History);
        }
    }

    /// <summary>The consumption that a single limit covers, compared with its threshold.</summary>
    internal sealed record EvaluatedLimit(
        decimal ActualValue,
        decimal RemainingValue,
        decimal UtilizationPercentage,
        bool IsExceeded,
        DateTime PeriodStart,
        DateTime PeriodEnd,
        IReadOnlyList<LimitPeriodResponse> History);
}

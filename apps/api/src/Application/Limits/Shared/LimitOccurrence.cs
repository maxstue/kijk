using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;

namespace Kijk.Application.Limits.Shared;

/// <summary>
/// Records threshold crossings in the same save as the triggering consumption change.
/// </summary>
internal static class LimitOccurrence
{
    /// <summary>Copies the values that count towards limits; the consumptions need their meters.</summary>
    internal static IReadOnlyList<ConsumptionSnapshot> Capture(IEnumerable<Consumption> consumptions) =>
        consumptions
            .Select(item => new ConsumptionSnapshot(item.ResourceId, item.Meter.Room, item.Date, item.CalculatedConsumption))
            .ToList();

    /// <summary>
    /// Stores on the affected active limits that the change made them reached.
    /// </summary>
    /// <returns>The limits that the change made reached, once per period; also for periods that have ended.</returns>
    internal static async Task<IReadOnlyList<ReachedLimitResponse>> RecordAsync(
        IAppDbContext dbContext,
        Guid spaceId,
        IReadOnlyCollection<ConsumptionSnapshot> before,
        IReadOnlyCollection<Consumption> consumptions,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        var after = Capture(consumptions);
        var resourceIds = before.Select(item => item.ResourceId)
            .Concat(after.Select(item => item.ResourceId))
            .Distinct()
            .ToList();

        var limits = await dbContext.Limits
            .Include(limit => limit.Resource.Unit)
            .Where(limit => limit.SpaceId == spaceId
                            && resourceIds.Contains(limit.ResourceId)
                            && limit.Active)
            .ToListAsync(cancellationToken);

        var reached = new List<ReachedLimitResponse>();
        foreach (var limit in limits)
        {
            var ranges = before
                .Where(item => limit.Covers(item.ResourceId, item.Room))
                .Select(item => LimitEvaluation.GetPeriodRange(limit.Period, item.Date))
                .Concat(after
                    .Where(item => limit.Covers(item.ResourceId, item.Room))
                    .Select(item => LimitEvaluation.GetPeriodRange(limit.Period, item.Date)))
                .Distinct();

            foreach (var (start, end) in ranges)
            {
                var beforeValue = before
                    .Where(item => limit.Covers(item.ResourceId, item.Room) && item.Date >= start && item.Date < end)
                    .Sum(item => item.CalculatedConsumption);
                var afterValue = after
                    .Where(item => limit.Covers(item.ResourceId, item.Room) && item.Date >= start && item.Date < end)
                    .Sum(item => item.CalculatedConsumption);

                if (limit.RecordOccurrence(beforeValue >= limit.Threshold, afterValue >= limit.Threshold, utcNow))
                {
                    reached.Add(new ReachedLimitResponse(
                        limit.Id, limit.Name, limit.Room, limit.Resource.Unit.Symbol, limit.Threshold, afterValue, limit.Period, start));
                }
            }
        }

        return reached;
    }

    internal sealed record ConsumptionSnapshot(Guid ResourceId, string? Room, DateTime Date, decimal CalculatedConsumption);
}
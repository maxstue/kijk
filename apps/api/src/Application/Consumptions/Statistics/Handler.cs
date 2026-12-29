using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Services;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.Statistics;

/// <summary>Calculates the consumption of a month and compares it with the previous month and year.</summary>
public class StatisticsHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>
    /// Sums the consumption of every resource with entries from the same month of the previous year until the end of the
    /// selected year, so resources without an entry in the month are listed as well.
    /// </summary>
    /// <param name="year">The selected year.</param>
    /// <param name="month">The selected month as English month name.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The statistics, or a validation error for an invalid year or month.</returns>
    public async Task<Result<GetStatsConsumptionsResponseWrapper>> HandleAsync(int year, string month, CancellationToken cancellationToken)
    {
        var period = MonthParser.Parse(year, month);
        if (period.IsError)
        {
            return period.Error;
        }

        var yearEnd = new DateTime(year + 1, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var selected = period.Value.Value;
        var next = selected.AddMonths(1);
        var previous = selected.AddMonths(-1);
        var lastYear = selected.AddYears(-1);
        var afterLastYear = lastYear.AddMonths(1);

        var stats = await dbContext.Consumptions
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId)
            .Where(item => item.Date >= lastYear && item.Date < yearEnd)
            .GroupBy(item => new
            {
                item.ResourceId,
                item.Resource.Name,
                item.Resource.Unit.Symbol,
                item.Resource.Color,
                item.Resource.Icon
            })
            .Select(group => new ConsumptionStatsResponse(
                new ConsumptionStatsResourceResponse(group.Key.ResourceId, group.Key.Name, group.Key.Symbol, group.Key.Color, group.Key.Icon),
                group.Sum(item => item.Date >= selected && item.Date < next ? item.CalculatedConsumption : 0m),
                null,
                null,
                null))
            .ToListAsync(cancellationToken);

        // The days of an average start at the entry before the month, which can be of any age.
        var comparedMeters = dbContext.Consumptions
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId)
            .Where(item => item.Date >= previous && item.Date < next || item.Date >= lastYear && item.Date < afterLastYear)
            .Select(item => item.MeterId);
        var timelines = (await dbContext.Consumptions
            .AsNoTracking()
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId && item.Date < next && comparedMeters.Contains(item.MeterId))
            .ToListAsync(cancellationToken))
            .ToLookup(item => item.ResourceId);

        return new GetStatsConsumptionsResponseWrapper([.. stats.Select(AddAverages)]);

        ConsumptionStatsResponse AddAverages(ConsumptionStatsResponse item)
        {
            var timeline = timelines[item.Resource.Id].ToList();
            var average = DailyAverage.Calculate(timeline, selected);
            return item with
            {
                DailyAverage = average,
                PreviousMonthChange = DailyAverage.CalculateChange(average, DailyAverage.Calculate(timeline, previous)),
                PreviousYearChange = DailyAverage.CalculateChange(average, DailyAverage.Calculate(timeline, lastYear))
            };
        }
    }
}
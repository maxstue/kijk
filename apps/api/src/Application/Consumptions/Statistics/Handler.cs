using System.Globalization;
using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.Statistics;

/// <summary>Calculates the consumption of a month and of the months to compare it with.</summary>
public class StatisticsHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>
    /// Sums the consumption of every resource with entries from the same month of the previous year until the end of the
    /// selected year, so resources without an entry in the month are listed as well.
    /// </summary>
    /// <param name="year">The selected year.</param>
    /// <param name="month">The selected month as English month name.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The statistics, or a validation error for an invalid month.</returns>
    public async Task<Result<GetStatsConsumptionsResponseWrapper>> HandleAsync(int year, string month, CancellationToken cancellationToken)
    {
        if (!DateTime.TryParseExact(month, "MMMM", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedMonth))
        {
            return Error.Validation($"Month '{month}' is invalid");
        }

        var yearEnd = new DateTime(year + 1, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var selected = new DateTime(year, parsedMonth.Month, 1, 0, 0, 0, DateTimeKind.Utc);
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
                group.Sum(item => item.Date >= previous && item.Date < selected ? item.CalculatedConsumption : 0m),
                group.Sum(item => item.Date < afterLastYear ? item.CalculatedConsumption : 0m)))
            .ToListAsync(cancellationToken);

        return new GetStatsConsumptionsResponseWrapper(stats);
    }
}
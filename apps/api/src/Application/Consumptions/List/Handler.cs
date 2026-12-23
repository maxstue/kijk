using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Services;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.List;

/// <summary>
/// Handler for getting consumptions by year.
/// </summary>
public class ListHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>Gets the consumptions of the active space, newest first.</summary>
    /// <param name="year">The year, or <see langword="null" /> for all years.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The consumptions.</returns>
    public async Task<Result<List<ConsumptionResponse>>> HandleAsync(int? year, CancellationToken cancellationToken)
    {
        var consumptions = await dbContext.Consumptions
            .AsNoTracking()
            .Where(x => x.SpaceId == currentUser.ActiveSpaceId)
            .Include(x => x.Resource.Unit)
            .Include(x => x.Meter)
            .ToListAsync(cancellationToken);

        var calculatedMeterReadings = consumptions
            .GroupBy(item => item.MeterId)
            .SelectMany(group => ConsumptionTimelineCalculator.CalculateMeterReadings(group))
            .ToDictionary(item => item.Key, item => item.Value);

        var response = consumptions
            .Where(item => year is null || item.Date.Year == year)
            .OrderByDescending(x => x.Date)
            .ThenByDescending(x => x.CreatedAt)
            .ThenByDescending(x => x.Id)
            .Select(item => item.ToResponse() with { CalculatedMeterReading = calculatedMeterReadings[item.Id] })
            .ToList();

        return response;
    }
}
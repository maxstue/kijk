using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Services;
using Kijk.Shared;

namespace Kijk.Application.Dashboard.MissingEntries;

/// <summary>Finds the meters of the active space that still need an entry for the last month.</summary>
public sealed class MissingEntriesHandler(IAppDbContext dbContext, CurrentUser currentUser, TimeProvider timeProvider)
{
    /// <summary>
    /// Gets the active meters whose next entry is overdue. Only the last month is reported, because an entry contains the
    /// consumption since the one before it and therefore also covers older gaps.
    /// </summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The last month and its missing meters.</returns>
    public async Task<Result<MissingEntriesResponse>> HandleAsync(CancellationToken cancellationToken)
    {
        var today = timeProvider.GetUtcNow().UtcDateTime;
        var entries = await dbContext.Consumptions
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId && !item.Meter.IsArchived)
            .Select(item => new { item.MeterId, ResourceName = item.Resource.Name, item.Date })
            .ToListAsync(cancellationToken);
        var meters = entries
            .GroupBy(item => new { item.MeterId, item.ResourceName })
            .Where(meter => EntrySchedule.IsOverdue(meter.Select(item => item.Date), today))
            .Select(meter => new MissingMeterResponse(meter.Key.MeterId, meter.Key.ResourceName))
            .OrderBy(meter => meter.ResourceName, StringComparer.OrdinalIgnoreCase)
            .ThenBy(meter => meter.Id)
            .ToList();
        var lastMonth = today.AddMonths(-1);

        return new MissingEntriesResponse(lastMonth.Year, lastMonth.Month, meters);
    }
}
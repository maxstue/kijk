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
        var lastMonth = today.AddMonths(-1);
        var meters = await dbContext.Meters
            .Where(meter => meter.SpaceId == currentUser.ActiveSpaceId && !meter.IsArchived)
            .OrderBy(meter => meter.Resource.Name)
            .ThenBy(meter => meter.Id)
            .Select(meter => new
            {
                meter.Id,
                ResourceName = meter.Resource.Name,
                EntryDates = dbContext.Consumptions.Where(entry => entry.MeterId == meter.Id).Select(entry => entry.Date).ToList()
            })
            .ToListAsync(cancellationToken);

        return new MissingEntriesResponse(lastMonth.Year, lastMonth.Month,
            [.. meters
                .Where(meter => EntrySchedule.IsOverdue(meter.EntryDates, today))
                .Select(meter => new MissingMeterResponse(meter.Id, meter.ResourceName))]);
    }
}
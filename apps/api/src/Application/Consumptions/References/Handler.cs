using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Services;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.References;

/// <summary>Finds what a new or edited entry is compared with while it is entered.</summary>
public sealed class ReferencesHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>Gets the references of every meter in the active space that has entries.</summary>
    /// <param name="date">The day of the entry.</param>
    /// <param name="entryId">The edited entry, or <see langword="null" /> for a new one.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>One item per meter, or a not-found error for an unknown entry.</returns>
    public async Task<Result<List<ConsumptionReferenceResponse>>> HandleAsync(DateOnly date, Guid? entryId, CancellationToken cancellationToken)
    {
        var consumptions = await dbContext.Consumptions
            .AsNoTracking()
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId)
            .ToListAsync(cancellationToken);
        var edited = consumptions.Find(item => item.Id == entryId);
        if (entryId is not null && edited is null)
        {
            return Error.NotFound("Consumption not found.");
        }

        var day = date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        return consumptions
            .GroupBy(item => item.MeterId)
            .Select(timeline => new ConsumptionReferenceResponse(
                timeline.Key,
                ConsumptionTimelineCalculator.OrderTimeline(timeline).Last().ValueType,
                ConsumptionReference.FindPreviousReading(timeline, day, edited),
                ConsumptionReference.EstimateMaximum(timeline, day, edited)))
            .ToList();
    }
}
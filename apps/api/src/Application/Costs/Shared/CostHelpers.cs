using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Costs.Shared;

/// <summary>Loads and saves costs for the cost handlers.</summary>
internal static class CostHelpers
{
    /// <summary>Loads costs together with the consumption of their months.</summary>
    /// <param name="dbContext">The database context.</param>
    /// <param name="costs">The costs to load.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>The costs, latest period first.</returns>
    internal static async Task<List<CostResponse>> LoadAsync(
        IAppDbContext dbContext,
        IQueryable<ResourceCost> costs,
        CancellationToken cancellationToken)
    {
        var rows = await costs
            .AsNoTracking()
            .OrderByDescending(cost => cost.End)
            .ThenBy(cost => cost.Resource.Name)
            .Select(cost => new
            {
                cost.Id,
                Resource = new ConsumptionResourceResponse(
                    cost.ResourceId,
                    cost.Resource.Name,
                    cost.Resource.Unit.Symbol,
                    cost.Resource.Color,
                    cost.Resource.Icon),
                cost.Start,
                cost.End,
                cost.Amount,
                cost.Note,
                // Meter readings bridge months without an entry, so only both ends of the period matter. A first reading
                // within the first month has no consumption yet and leaves the days before it open.
                IsCovered = dbContext.Consumptions.Any(item => item.SpaceId == cost.SpaceId
                                                               && item.ResourceId == cost.ResourceId
                                                               && (item.Date <= cost.Start
                                                                   || (item.Date < cost.Start.AddMonths(1) && item.CalculatedConsumption > 0)))
                            && dbContext.Consumptions.Any(item => item.SpaceId == cost.SpaceId
                                                                  && item.ResourceId == cost.ResourceId
                                                                  && item.Date >= cost.End.AddMonths(-1)
                                                                  && item.Date < cost.End),
                Consumption = dbContext.Consumptions
                    .Where(item => item.SpaceId == cost.SpaceId
                                   && item.ResourceId == cost.ResourceId
                                   && item.Date >= cost.Start
                                   && item.Date < cost.End)
                    .Sum(item => item.CalculatedConsumption)
            })
            .ToListAsync(cancellationToken);

        return
        [
            .. rows.Select(row => new CostResponse(
                row.Id,
                row.Resource,
                DateOnly.FromDateTime(row.Start),
                DateOnly.FromDateTime(row.End.AddMonths(-1)),
                row.Amount,
                row.Note,
                row.IsCovered ? row.Consumption : null))
        ];
    }

    /// <summary>Saves a new or changed cost unless its period overlaps with another one of the same resource.</summary>
    /// <param name="dbContext">The database context that tracks the cost.</param>
    /// <param name="cost">The new or changed cost.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>The saved cost, or a conflict.</returns>
    internal static async Task<Result<CostResponse>> SaveAsync(IAppDbContext dbContext, ResourceCost cost, CancellationToken cancellationToken)
    {
        if (await OverlapsAsync(dbContext, cost, cancellationToken))
        {
            return OverlapError;
        }

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Another request saved the same period meanwhile.
            if (!await OverlapsAsync(dbContext, cost, cancellationToken))
            {
                throw;
            }

            return OverlapError;
        }

        return (await LoadAsync(dbContext, dbContext.ResourceCosts.Where(item => item.Id == cost.Id), cancellationToken)).Single();
    }

    private static Error OverlapError => Error.Conflict("There is already a cost for at least one of these months");

    private static Task<bool> OverlapsAsync(IAppDbContext dbContext, ResourceCost cost, CancellationToken cancellationToken) =>
        dbContext.ResourceCosts.AnyAsync(
            item => item.Id != cost.Id
                    && item.SpaceId == cost.SpaceId
                    && item.ResourceId == cost.ResourceId
                    && item.Start < cost.End
                    && item.End > cost.Start,
            cancellationToken);
}
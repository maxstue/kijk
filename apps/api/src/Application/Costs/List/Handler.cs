using Kijk.Application.Costs.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Costs.List;

/// <summary>Handler for getting the costs of the active space.</summary>
public sealed class ListHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>Gets all costs with the consumption of their months, latest period first.</summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The costs.</returns>
    public async Task<Result<List<CostResponse>>> HandleAsync(CancellationToken cancellationToken) =>
        await CostHelpers.LoadAsync(
            dbContext,
            dbContext.ResourceCosts.Where(item => item.SpaceId == currentUser.ActiveSpaceId),
            cancellationToken);
}
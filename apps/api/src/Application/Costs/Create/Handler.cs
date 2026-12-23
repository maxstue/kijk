using Kijk.Application.Costs.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Resources;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Costs.Create;

/// <summary>Handler for adding the cost of a resource.</summary>
public sealed class CreateHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>Creates a cost for a resource that is available in the active space.</summary>
    /// <param name="request">The cost data.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The created cost, or a not-found/conflict error.</returns>
    public async Task<Result<CostResponse>> HandleAsync(CreateCostRequest request, CancellationToken cancellationToken)
    {
        var space = await dbContext.Spaces.FirstOrDefaultAsync(item => item.Id == currentUser.ActiveSpaceId, cancellationToken);
        var resource = await dbContext.GetUserAvailableResources(currentUser)
            .FirstOrDefaultAsync(item => item.Id == request.ResourceId, cancellationToken);
        if (space is null || resource is null)
        {
            return Error.NotFound("Resource is not available in the active space");
        }

        var cost = ResourceCost.Create(space, resource, request.FirstMonth, request.LastMonth, request.Amount, request.Note);
        dbContext.ResourceCosts.Add(cost);

        return await CostHelpers.SaveAsync(dbContext, cost, cancellationToken);
    }
}
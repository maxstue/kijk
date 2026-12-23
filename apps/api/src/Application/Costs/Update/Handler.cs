using Kijk.Application.Costs.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Costs.Update;

/// <summary>Handler for correcting a cost.</summary>
public sealed class UpdateHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>Replaces period, amount and note of a cost of the active space.</summary>
    /// <param name="id">The cost id.</param>
    /// <param name="request">The new values.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The updated cost, or a not-found/conflict error.</returns>
    public async Task<Result<CostResponse>> HandleAsync(Guid id, UpdateCostRequest request, CancellationToken cancellationToken)
    {
        var cost = await dbContext.ResourceCosts
            .FirstOrDefaultAsync(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId, cancellationToken);
        if (cost is null)
        {
            return Error.NotFound("Cost could not be found");
        }

        cost.Update(request.FirstMonth, request.LastMonth, request.Amount, request.Note);

        return await CostHelpers.SaveAsync(dbContext, cost, cancellationToken);
    }
}
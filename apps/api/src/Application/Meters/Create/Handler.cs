using Kijk.Application.Meters.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Resources;
using Kijk.Domain.Entities;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Meters.Create;

/// <summary>Handler for adding a meter to a resource.</summary>
public class CreateHandler(IAppDbContext dbContext, CurrentUser currentUser, ILogger<CreateHandler> logger)
{
    /// <summary>Creates a meter for a resource that is available in the active space.</summary>
    /// <param name="request">The meter data.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The created meter, or a not-found/conflict error.</returns>
    public async Task<Result<MeterResponse>> HandleAsync(CreateMeterRequest request, CancellationToken cancellationToken)
    {
        var space = await dbContext.Spaces.FirstOrDefaultAsync(item => item.Id == currentUser.ActiveSpaceId, cancellationToken);
        var resource = await dbContext.GetUserAvailableResources(currentUser)
            .FirstOrDefaultAsync(item => item.Id == request.ResourceId, cancellationToken);
        if (space is null || resource is null)
        {
            logger.LogWarning("Resource with id '{ResourceId}' is not available to user '{UserId}'", request.ResourceId, currentUser.Id);
            return Error.NotFound("Resource is not available in the active space");
        }

        var meter = Meter.Create(space, resource, request.Name, request.Room);
        if (await MeterHelpers.FindConflictAsync(dbContext, meter, cancellationToken) is { } conflict)
        {
            return conflict;
        }

        dbContext.Meters.Add(meter);
        await dbContext.SaveChangesAsync(cancellationToken);

        return meter.ToResponse();
    }
}
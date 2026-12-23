using Kijk.Application.Meters.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Meters.Update;

/// <summary>Handler for renaming, moving and archiving a meter.</summary>
public class UpdateHandler(IAppDbContext dbContext, CurrentUser currentUser, ILogger<UpdateHandler> logger)
{
    /// <summary>Replaces name, room and archive state of a meter of the active space. Its entries stay unchanged.</summary>
    /// <param name="id">The meter id.</param>
    /// <param name="request">The new state.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The updated meter, or a not-found/conflict error.</returns>
    public async Task<Result<MeterResponse>> HandleAsync(Guid id, UpdateMeterRequest request, CancellationToken cancellationToken)
    {
        var meter = await dbContext.Meters
            .FirstOrDefaultAsync(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId, cancellationToken);
        if (meter is null)
        {
            logger.LogWarning("Meter with id '{MeterId}' not found", id);
            return Error.NotFound("Meter not found");
        }

        meter.Update(request.Name, request.Room, request.IsArchived);
        if (await MeterHelpers.FindConflictAsync(dbContext, meter, cancellationToken) is { } conflict)
        {
            return conflict;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return meter.ToResponse();
    }
}
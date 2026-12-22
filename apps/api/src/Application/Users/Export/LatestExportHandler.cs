using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Users.Export;

/// <summary>Reads the state of the current user's latest data export.</summary>
public sealed class LatestExportHandler(IAppDbContext dbContext, CurrentUser currentUser, TimeProvider timeProvider)
{
    /// <summary>Reads the latest export that has not expired.</summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The latest export, if any.</returns>
    public async Task<LatestDataExportResponse> HandleAsync(CancellationToken cancellationToken)
    {
        var userId = currentUser.Id;
        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        return new LatestDataExportResponse(await dbContext.DataExports
            .AsNoTracking()
            .Where(item => item.UserId == userId && item.ExpiresAt > utcNow)
            .OrderByDescending(item => item.CreatedAt)
            .ToResponse()
            .FirstOrDefaultAsync(cancellationToken));
    }
}
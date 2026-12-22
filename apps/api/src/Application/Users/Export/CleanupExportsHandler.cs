using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Users.Export;

/// <summary>
/// Deletes expired data exports and fails open ones whose job was lost, so the user can request a new export. Runs
/// every hour while the API is up; readers already skip expired exports.
/// </summary>
public sealed class CleanupExportsHandler(IAppDbContext dbContext, TimeProvider timeProvider, ILogger<CleanupExportsHandler> logger)
{
    /// <summary>Runs the cleanup.</summary>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>The number of deleted exports.</returns>
    public async Task<int> CleanupAsync(CancellationToken cancellationToken)
    {
        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        var openSince = utcNow.Subtract(DataExport.OpenLifetime);

        var deleted = await dbContext.DataExports.Where(item => item.ExpiresAt <= utcNow).ExecuteDeleteAsync(cancellationToken);
        var failed = await dbContext.DataExports
            .Where(item => (item.Status == DataExportStatus.Pending || item.Status == DataExportStatus.Running) && item.CreatedAt <= openSince)
            .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.Status, DataExportStatus.Failed)
                    .SetProperty(item => item.CompletedAt, utcNow),
                cancellationToken);

        if (deleted + failed > 0 && logger.IsEnabled(LogLevel.Information))
        {
            logger.LogInformation("Data export cleanup deleted {Exports} expired exports and failed {FailedExports} lost ones", deleted, failed);
        }

        return deleted;
    }
}
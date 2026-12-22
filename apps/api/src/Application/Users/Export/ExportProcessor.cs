using System.Data;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Security;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Users.Export;

/// <summary>
/// Runs a requested data export in the background: collects the data, packs it and stores the encrypted archive. It
/// can run again after a crash and only logs ids and sizes.
/// </summary>
public sealed class ExportProcessor(
    IAppDbContext dbContext,
    ExportCollector collector,
    IFileProtector protector,
    TimeProvider timeProvider,
    ILogger<ExportProcessor> logger)
{
    /// <summary>The encryption purpose of data exports.</summary>
    internal const string ProtectionPurpose = "Kijk.Users.DataExport.v1";

    /// <summary>Creates the archive of an open export; finished exports stay unchanged.</summary>
    /// <param name="exportId">The export.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>A task that completes when the export is ready or failed.</returns>
    public async Task ProcessAsync(Guid exportId, CancellationToken cancellationToken)
    {
        var export = await dbContext.DataExports.FirstOrDefaultAsync(item => item.Id == exportId, cancellationToken);
        if (export is null || !export.Start())
        {
            return;
        }

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            var archive = await CollectAsync(export.UserId, cancellationToken);
            if (archive is null)
            {
                return;
            }

            var content = ExportArchiveWriter.Write(archive);
            export.Complete(protector.Protect(ProtectionPurpose, content), timeProvider.GetUtcNow().UtcDateTime);
            await dbContext.SaveChangesAsync(cancellationToken);
            if (logger.IsEnabled(LogLevel.Information))
            {
                logger.LogInformation("Data export {ExportId} is ready with {Bytes} bytes", exportId, content.Length);
            }
        }
        catch (DbUpdateConcurrencyException)
        {
            // Another run finished the export, the cleanup gave it up, or the account was deleted meanwhile.
            if (logger.IsEnabled(LogLevel.Information))
            {
                logger.LogInformation("Data export {ExportId} changed while it ran", exportId);
            }
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            // Only the exception type is logged: messages can contain exported data.
            logger.LogError("Data export {ExportId} failed with {ExceptionType}", exportId, exception.GetType().Name);
            await FailAsync(exportId, cancellationToken);
        }
    }

    private async Task<ExportArchive?> CollectAsync(Guid userId, CancellationToken cancellationToken)
    {
        // One snapshot for all queries, so the files of an archive fit together.
        await using var transaction = await dbContext.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, cancellationToken);
        var archive = await collector.CollectAsync(userId, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return archive;
    }

    private async Task FailAsync(Guid exportId, CancellationToken cancellationToken)
    {
        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        // Still pending when already the start could not be saved; it must not block the next request either.
        await dbContext.DataExports
            .Where(item => item.Id == exportId && (item.Status == DataExportStatus.Pending || item.Status == DataExportStatus.Running))
            .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.Status, DataExportStatus.Failed)
                    .SetProperty(item => item.CompletedAt, utcNow),
                cancellationToken);
    }
}
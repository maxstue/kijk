using Kijk.Application.Shared.Jobs;
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Users.Export;

/// <summary>
/// Starts exporting all data the current user may see. The export itself runs as a durable background job.
/// </summary>
public sealed class RequestExportHandler(IAppDbContext dbContext, CurrentUser currentUser, IJobQueue queue, TimeProvider timeProvider)
{
    /// <summary>
    /// Queues a new export, which replaces an earlier finished one. While an export is open, it is returned instead.
    /// </summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The open export.</returns>
    public async Task<DataExportResponse> HandleAsync(CancellationToken cancellationToken)
    {
        var userId = currentUser.Id;
        if (await FindOpenAsync(userId, cancellationToken) is { } open)
        {
            return open;
        }

        var export = DataExport.Create(userId, timeProvider.GetUtcNow().UtcDateTime);
        try
        {
            // The queue commits the transaction, so the earlier export only goes when the new one is saved.
            await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
            await dbContext.DataExports
                .Where(item => item.UserId == userId && (item.Status == DataExportStatus.Ready || item.Status == DataExportStatus.Failed))
                .ExecuteDeleteAsync(cancellationToken);
            dbContext.DataExports.Add(export);
            await queue.SaveChangesAndEnqueueAsync(new ExportUserData(export.Id), cancellationToken);
            return export.ToResponse();
        }
        catch (DbUpdateException)
        {
            // The unique index rejects a second open export when two requests arrive at the same time.
            if (await FindOpenAsync(userId, cancellationToken) is { } concurrent)
            {
                return concurrent;
            }

            throw;
        }
    }

    private Task<DataExportResponse?> FindOpenAsync(Guid userId, CancellationToken cancellationToken) =>
        dbContext.DataExports
            .AsNoTracking()
            .Where(item => item.UserId == userId && (item.Status == DataExportStatus.Pending || item.Status == DataExportStatus.Running))
            .ToResponse()
            .FirstOrDefaultAsync(cancellationToken);
}
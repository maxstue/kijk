using System.Globalization;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Security;
using Kijk.Shared;

namespace Kijk.Application.Users.Export;

/// <summary>A decrypted data export.</summary>
/// <param name="Content">The ZIP archive.</param>
/// <param name="FileName">The suggested download file name.</param>
public sealed record DataExportFile(byte[] Content, string FileName);

/// <summary>Reads a finished data export of the current user.</summary>
public sealed class DownloadExportHandler(
    IAppDbContext dbContext,
    CurrentUser currentUser,
    IFileProtector protector,
    TimeProvider timeProvider)
{
    /// <summary>Decrypts the archive of an export.</summary>
    /// <param name="exportId">The export.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The archive, or a not-found error for exports that are not ready, expired or of another user.</returns>
    public async Task<Result<DataExportFile>> HandleAsync(Guid exportId, CancellationToken cancellationToken)
    {
        var userId = currentUser.Id;
        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        var export = await dbContext.DataExports
            .AsNoTracking()
            .Where(item => item.Id == exportId
                           && item.UserId == userId
                           && item.Status == DataExportStatus.Ready
                           && item.ExpiresAt > utcNow)
            .Select(item => new { item.Content, item.CreatedAt })
            .FirstOrDefaultAsync(cancellationToken);
        if (export?.Content is null)
        {
            return Error.NotFound("The export does not exist or has expired");
        }

        var createdAt = export.CreatedAt.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture);
        return new DataExportFile(protector.Unprotect(ExportProcessor.ProtectionPurpose, export.Content), $"kijk-export-{createdAt}.zip");
    }
}
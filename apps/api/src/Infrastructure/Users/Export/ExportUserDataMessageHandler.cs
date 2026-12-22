using Kijk.Application.Users.Export;

namespace Kijk.Infrastructure.Users.Export;

/// <summary>
/// Wolverine handler for data exports. It only delegates to <see cref="ExportProcessor" />.
/// </summary>
public static class ExportUserDataMessageHandler
{
    /// <summary>Creates the archive of a requested export.</summary>
    /// <param name="message">The message.</param>
    /// <param name="processor">The export processor.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>A task that completes when the export is ready or failed.</returns>
    public static Task Handle(ExportUserData message, ExportProcessor processor, CancellationToken cancellationToken) =>
        processor.ProcessAsync(message.ExportId, cancellationToken);
}
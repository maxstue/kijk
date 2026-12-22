using Kijk.Application.Users.Export;
using Kijk.Infrastructure.Jobs;

// Keep message namespaces stable: persisted Wolverine envelopes refer to these type identities.
namespace Kijk.Infrastructure.Users.Export;

/// <summary>Hourly trigger for the data export cleanup, scheduled in <see cref="JobsDependencyInjection" />.</summary>
#pragma warning disable S2094 // Wolverine routes by message type; the trigger carries no data.
public sealed record CleanupDataExports;
#pragma warning restore S2094

/// <summary>Runs <see cref="CleanupExportsHandler" /> for each <see cref="CleanupDataExports" /> occurrence.</summary>
public static class CleanupDataExportsMessageHandler
{
    public static Task Handle(CleanupDataExports _, CleanupExportsHandler handler, CancellationToken cancellationToken) =>
        handler.CleanupAsync(cancellationToken);
}
using System.Diagnostics;
using OpenTelemetry;

namespace Kijk.Infrastructure.Telemetry;

/// <summary>
/// Reduces every finished span to technical fields before any exporter sees it, so Sentry and PostHog receive the same
/// spans. Only allowlisted attributes remain: SQL text, connection details, URLs, client addresses and exception
/// messages never leave the process. Parentless Npgsql spans from background polling are excluded from export.
/// </summary>
internal sealed class TraceScrubbingProcessor : BaseProcessor<Activity>
{
    private const string ExceptionEvent = "exception";

    private static readonly HashSet<string> AllowedTags =
    [
        // Request
        "http.request.method", "http.response.status_code", "http.route", "url.scheme", "network.protocol.name", "network.protocol.version",
        "server.address", "server.port",
        // Outcome
        "error.type", "db.response.status_code",
        // Database, without statement text and connection details
        "db.system", "db.system.name", "db.namespace", "db.operation.name", "db.collection.name",
        // Background jobs
        "messaging.system", "messaging.operation.type", "messaging.destination.name", "wolverine.message_type",
        // Links a span to the response header and to the errors of the request
        TelemetryEventScrubber.CorrelationIdTag
    ];

    /// <inheritdoc />
    public override void OnEnd(Activity data)
    {
        // SamplingParameters has no activity source. Filter Npgsql here, before all exporters,
        // so parentless HTTP calls remain observable. Exception events cannot be scrubbed, so
        // those spans are excluded too; failures still reach error reporting and the request status.
        if (data.Source.Name == "Npgsql" && data.ParentSpanId == default
            || data.Events.Any(spanEvent => spanEvent.Name == ExceptionEvent))
        {
            data.ActivityTraceFlags = ActivityTraceFlags.None;
            return;
        }

        foreach (var key in data.TagObjects.Select(tag => tag.Key).Where(key => !AllowedTags.Contains(key)).ToArray())
        {
            data.SetTag(key, null);
        }

        // The status description often holds an exception message; the status code is enough.
        if (data.Status == ActivityStatusCode.Error)
        {
            data.SetStatus(ActivityStatusCode.Error);
        }
    }
}
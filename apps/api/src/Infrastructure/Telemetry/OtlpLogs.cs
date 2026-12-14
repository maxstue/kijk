using Kijk.Shared;
using OpenTelemetry;
using Serilog;
using Serilog.Configuration;
using Serilog.Core;
using Serilog.Events;
using Serilog.Sinks.OpenTelemetry;

namespace Kijk.Infrastructure.Telemetry;

/// <summary>
/// Exports the logs that the Serilog configuration lets through (its minimum levels and filters decide which) over OTLP to
/// Sentry and PostHog. Each record keeps its message template and only allowlisted properties; argument values, request
/// paths, exception messages and scopes never leave the process.
/// </summary>
internal static class OtlpLogs
{
    // Values that describe the technical outcome only. Everything else, such as RequestPath or handler arguments, is dropped.
    private static readonly HashSet<string> AllowedProperties =
        [Constants.SourceContextPropertyName, "RequestMethod", AppConstants.RequestRoute, "StatusCode", "Elapsed", "ExceptionType"];

    // The telemetry libraries' own warnings would feed back into the pipeline that reports them.
    private static readonly string[] TelemetrySources = ["OpenTelemetry", "Serilog.Sinks.OpenTelemetry", "Sentry", "PostHog"];

    /// <summary>Adds the OTLP log export for the configured destinations.</summary>
    /// <param name="logger">The Serilog configuration.</param>
    /// <param name="destinations">The configured telemetry destinations.</param>
    /// <param name="environment">The host environment name.</param>
    /// <param name="version">The service version, the same one traces report.</param>
    /// <returns>The Serilog configuration.</returns>
    public static LoggerConfiguration WriteToOtlp(this LoggerConfiguration logger, TelemetryDestinations destinations, string environment, string? version)
    {
        if (!destinations.Any)
        {
            return logger;
        }

        Dictionary<string, object> resource = new()
        {
            ["service.name"] = TelemetryDependencyInjection.ServiceName,
            ["deployment.environment.name"] = environment.ToLowerInvariant()
        };
        if (version is not null)
        {
            resource["service.version"] = version;
        }

        // `ignoreEnvironment`: Railway's OTEL_* variables (service name, endpoint, headers) describe its own collector and
        // must not override the explicit destinations and resource.
        var export = LoggerSinkConfiguration.Wrap(sink => new AllowlistSink(sink), exporters =>
            {
                if (destinations.Sentry && Uri.TryCreate(destinations.SentryDsn, UriKind.Absolute, out var dsn))
                {
                    var host = new UriBuilder(dsn) { UserName = "", Password = "", Query = "", Fragment = "", Path = "" }.Uri;
                    exporters.OpenTelemetry(options => Configure(options, resource,
                        new(host, $"api/{dsn.Segments[^1].TrimEnd('/')}/integration/otlp/v1/logs"),
                        "x-sentry-auth", $"sentry sentry_key={dsn.UserInfo.Split(':')[0]}"), ignoreEnvironment: true);
                }

                if (destinations.PostHog)
                {
                    exporters.OpenTelemetry(options => Configure(options, resource,
                        new(destinations.PostHogHost, "/i/v1/logs"), "Authorization", $"Bearer {destinations.PostHogToken}"), ignoreEnvironment: true);
                }
            });

        return logger.WriteTo.Logger(otlp => otlp.Filter.ByExcluding(IsTelemetryLog).WriteTo.Sink(export));
    }

    private static bool IsTelemetryLog(LogEvent logEvent) =>
        logEvent.Properties.TryGetValue(Constants.SourceContextPropertyName, out var value)
        && value is ScalarValue { Value: string source }
        && TelemetrySources.Any(prefix => source.StartsWith(prefix, StringComparison.Ordinal));

    private static void Configure(BatchedOpenTelemetrySinkOptions options, Dictionary<string, object> resource, Uri endpoint, string header, string value)
    {
        options.LogsEndpoint = endpoint.ToString();
        options.Protocol = OtlpProtocol.HttpProtobuf;
        options.Headers = new Dictionary<string, string> { [header] = value };
        options.ResourceAttributes = resource;
        options.IncludedData = IncludedData.TemplateBody | IncludedData.TraceIdField | IncludedData.SpanIdField
            | IncludedData.SpecRequiredResourceAttributes;
        // The exporter's own requests are not traced, which would feed back into the same pipeline.
        options.OnBeginSuppressInstrumentation = SuppressInstrumentationScope.Begin;
    }

    /// <summary>
    /// Forwards the template, level, trace context and allowlisted properties; the exception is reduced to its type, because
    /// arguments and exception messages can hold personal or financial data.
    /// </summary>
    private sealed class AllowlistSink(ILogEventSink inner) : ILogEventSink, IDisposable
    {
        public void Emit(LogEvent logEvent)
        {
            var properties = logEvent.Properties
                .Where(property => AllowedProperties.Contains(property.Key))
                .Select(property => new LogEventProperty(property.Key, property.Value))
                .ToList();
            if (logEvent.Exception is { } exception)
            {
                properties.Add(new LogEventProperty("ExceptionType", new ScalarValue(exception.GetType().FullName)));
            }

            inner.Emit(new LogEvent(logEvent.Timestamp, logEvent.Level, null, logEvent.MessageTemplate, properties,
                logEvent.TraceId ?? default, logEvent.SpanId ?? default));
        }

        public void Dispose() => (inner as IDisposable)?.Dispose();
    }
}
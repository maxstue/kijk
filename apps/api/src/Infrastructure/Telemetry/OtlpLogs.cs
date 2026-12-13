using OpenTelemetry;
using Serilog;
using Serilog.Configuration;
using Serilog.Core;
using Serilog.Events;
using Serilog.Filters;
using Serilog.Sinks.OpenTelemetry;

namespace Kijk.Infrastructure.Telemetry;

/// <summary>Exports Kijk log templates over OTLP to Sentry and PostHog, without arguments, exceptions or request scopes.</summary>
internal static class OtlpLogs
{
    /// <summary>Adds the OTLP log export for the configured destinations; third-party logs stay local.</summary>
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

        return logger.WriteTo.Logger(otlp => LoggerSinkConfiguration.Wrap(otlp
                .MinimumLevel.Information()
                .Filter.ByIncludingOnly(Matching.FromSource("Kijk"))
                .WriteTo, sink => new TemplateOnlySink(sink), exporters =>
            {
                if (destinations.Sentry && Uri.TryCreate(destinations.SentryDsn, UriKind.Absolute, out var dsn))
                {
                    var host = new UriBuilder(dsn) { UserName = "", Password = "", Query = "", Fragment = "", Path = "" }.Uri;
                    exporters.OpenTelemetry(options => Configure(options, resource,
                        new(host, $"api/{dsn.Segments[^1].TrimEnd('/')}/integration/otlp/v1/logs"),
                        "x-sentry-auth", $"sentry sentry_key={dsn.UserInfo.Split(':')[0]}"));
                }

                if (destinations.PostHog)
                {
                    exporters.OpenTelemetry(options => Configure(options, resource,
                        new(destinations.PostHogHost, "/i/v1/logs"), "Authorization", $"Bearer {destinations.PostHogToken}"));
                }
            }));
    }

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

    /// <summary>Forwards only the template, level, source and trace context; arguments can hold personal or financial data.</summary>
    private sealed class TemplateOnlySink(ILogEventSink inner) : ILogEventSink, IDisposable
    {
        public void Emit(LogEvent logEvent)
        {
            var source = logEvent.Properties.TryGetValue(Constants.SourceContextPropertyName, out var context)
                ? new[] { new LogEventProperty(Constants.SourceContextPropertyName, context) }
                : [];
            inner.Emit(new LogEvent(logEvent.Timestamp, logEvent.Level, null, logEvent.MessageTemplate, source,
                logEvent.TraceId ?? default, logEvent.SpanId ?? default));
        }

        public void Dispose() => (inner as IDisposable)?.Dispose();
    }
}
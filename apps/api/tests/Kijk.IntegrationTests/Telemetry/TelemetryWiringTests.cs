using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using Kijk.Application.Shared.Features;
using Kijk.Infrastructure.Configuration;
using Kijk.Infrastructure.FeatureFlags;
using Kijk.Infrastructure.Telemetry;
using Kijk.Shared;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using OpenTelemetry.Exporter;
using OpenTelemetry.Trace;
using Testcontainers.PostgreSql;

namespace Kijk.IntegrationTests.Telemetry;

// Runs the production telemetry registration with Sentry and PostHog configured; both point to a local recorder.
[NotInParallel]
public class TelemetryWiringTests
{
    private const string Secret = "jane@example.test";

    [Test]
    public async Task BothLogDestinationsReceiveLogsWithAllowlistedPropertiesOnly()
    {
        await using var recorder = Recorder.Start();
        // Railway injects its own service name; the explicit destinations and resource must win over OTEL_* variables.
        var railwayServiceName = Environment.GetEnvironmentVariable("OTEL_SERVICE_NAME");
        Environment.SetEnvironmentVariable("OTEL_SERVICE_NAME", "railway-api-test");
        await using (var app = await StartAsync(recorder))
        {
            var destinations = app.Services.GetRequiredService<TelemetryDestinations>();
            using var logger = new Serilog.LoggerConfiguration().WriteToOtlp(destinations,
                TelemetryDependencyInjection.Resource("Testing", new ConfigurationBuilder().AddInMemoryCollection(
                    new Dictionary<string, string?> { ["RAILWAY_DEPLOYMENT_ID"] = "log-deployment" }).Build())).CreateLogger();
            Environment.SetEnvironmentVariable("OTEL_SERVICE_NAME", railwayServiceName);
            using var activity = new Activity("request").Start();
            logger.ForContext("SourceContext", "Kijk.Application.Test").Information("Imported for {Account}", Secret);
            logger.ForContext("SourceContext", "Serilog.AspNetCore.RequestLoggingMiddleware")
                .ForContext("RequestPath", $"/api/spaces/{Secret}/accounts")
                .ForContext(AppConstants.RequestRoute, "/api/spaces/{spaceId}/accounts")
                .Information("HTTP {RequestMethod} {RequestPath} responded {StatusCode} in {Elapsed:0.0000} ms", "GET", $"/api/spaces/{Secret}/accounts", 418, 12.5);
            logger.ForContext("SourceContext", "Microsoft.EntityFrameworkCore.Test").Warning(new TimeoutException(Secret), "Query for {Email} was slow", Secret);
            // Which logs are exported is decided by the Serilog levels; the telemetry libraries' own logs never are.
            logger.ForContext("SourceContext", "OpenTelemetry.Exporter").Warning("telemetry-warning");
        }

        // The app's own startup warnings are exported too, so a destination can receive several batches.
        var logs = recorder.Requests.Where(request => request.Path.EndsWith("/logs", StringComparison.Ordinal)).ToList();
        await Assert.That(logs.Select(item => item.Path).Distinct()).IsEquivalentTo(["/i/v1/logs", "/api/2/integration/otlp/v1/logs"]);
        await Assert.That(logs.Where(item => item.Path == "/i/v1/logs").Select(item => item.Headers["authorization"]).Distinct()).IsEquivalentTo(["Bearer phc_test"]);
        await Assert.That(logs.Where(item => item.Path != "/i/v1/logs").Select(item => item.Headers["x-sentry-auth"]).Distinct()).IsEquivalentTo(["sentry sentry_key=publickey"]);
        foreach (var body in logs.GroupBy(log => log.Path).Select(group => string.Concat(group.Select(log => log.Body))))
        {
            await Assert.That(body).Contains("kijk-api");
            await Assert.That(body).DoesNotContain("railway-api-test");
            await Assert.That(body).Contains("log-deployment");
            await Assert.That(body).Contains("Imported for {Account}");
            await Assert.That(body).Contains("/api/spaces/{spaceId}/accounts");
            await Assert.That(body).Contains("Query for {Email} was slow");
            await Assert.That(body).Contains(typeof(TimeoutException).FullName!);
            await Assert.That(body).DoesNotContain(Secret);
            await Assert.That(body).DoesNotContain("telemetry-warning");
        }
    }

    [Test]
    public async Task FeatureFlagsAreEvaluatedWithoutSendingUserDataOrTraceHeaders()
    {
        await using var recorder = Recorder.Start();
        await using var app = await StartAsync(recorder);
        using var source = new ActivitySource("Wolverine");
        using var request = source.StartActivity("request");

        var enabled = await app.Services.GetRequiredService<IFeatureFlags>().IsEnabledAsync(AppConstants.Features.Finances, CancellationToken.None);

        await Assert.That(enabled).IsTrue();
        var definitions = recorder.Requests.Single(item => item.Path == "/flags/definitions");
        await Assert.That(definitions.Query).IsEqualTo("?token=phc_test");
        await Assert.That(definitions.Headers["authorization"]).IsEqualTo("Bearer phs_test");
        await Assert.That(definitions.Headers.Keys).DoesNotContain("traceparent");
        await Assert.That(definitions.Headers.Keys).DoesNotContain("sentry-trace");
        await Assert.That(definitions.Headers.Keys).DoesNotContain("baggage");
        await Assert.That(definitions.Body).IsEmpty();
    }

    [Test]
    public async Task BothToolsReceiveOnlyScrubbedSpans()
    {
        await using var recorder = Recorder.Start();
        await using var app = await StartAsync(recorder);
        using (var source = new ActivitySource("Wolverine"))
        {
            using (var span = source.StartActivity("job"))
            {
                span?.SetTag("messaging.system", "wolverine-test");
                span?.SetTag("user.email", Secret);
            }

            // Exception events cannot be scrubbed; the exporters decide in OnEnd, so the scrubber has to drop the span first.
            using var failed = source.StartActivity("failed-job");
            failed?.AddException(new InvalidOperationException(Secret));
        }

        app.Services.GetRequiredService<TracerProvider>().ForceFlush();

        var exports = recorder.Requests.Where(item => item.Path.EndsWith("/v1/traces", StringComparison.Ordinal)).ToList();
        await Assert.That(exports.Select(item => item.Path)).IsEquivalentTo(["/i/v1/traces", "/api/2/integration/otlp/v1/traces"]);
        foreach (var export in exports)
        {
            await Assert.That(export.Body).Contains("kijk-api").Because(export.Path);
            await Assert.That(export.Body).Contains("wolverine-test").Because(export.Path);
            await Assert.That(export.Body).DoesNotContain(Secret).Because(export.Path);
            await Assert.That(export.Body).DoesNotContain("failed-job").Because(export.Path);
        }
    }

    [Test]
    public async Task RailwayExportsWithoutOtherDestinationsAndKeepsTraceContext()
    {
        await using var recorder = Recorder.Start();
        var variables = new Dictionary<string, string?>
        {
            ["OTEL_EXPORTER_OTLP_ENDPOINT"] = recorder.BaseAddress.ToString(),
            ["OTEL_EXPORTER_OTLP_PROTOCOL"] = "http/protobuf",
            ["OTEL_SERVICE_NAME"] = "railway-api-test",
            ["OTEL_SERVICE_VERSION"] = "railway-version-test",
            ["RAILWAY_DEPLOYMENT_ID"] = "railway-deployment-test"
        };
        var previous = variables.ToDictionary(item => item.Key, item => Environment.GetEnvironmentVariable(item.Key));
        try
        {
            foreach (var item in variables)
            {
                Environment.SetEnvironmentVariable(item.Key, item.Value);
            }

            await using var app = await StartAsync(recorder, variables);
            await using var database = new PostgreSqlBuilder("postgres:18-alpine").WithDatabase("test-database").Build();
            await database.StartAsync();
            var parent = new ActivityContext(ActivityTraceId.CreateRandom(), ActivitySpanId.CreateRandom(), ActivityTraceFlags.Recorded, isRemote: true);
            using (var source = new ActivitySource("Wolverine"))
            {
                using var span = source.StartActivity("database-job", ActivityKind.Internal, parent);
                await Assert.That(span).IsNotNull();
                await Assert.That(span!.TraceId).IsEqualTo(parent.TraceId);
                await using var connection = new NpgsqlConnection(database.GetConnectionString());
                await connection.OpenAsync();
                await using var command = new NpgsqlCommand("SELECT @value", connection);
                command.Parameters.AddWithValue("value", Secret);
                await Assert.That(await command.ExecuteScalarAsync()).IsEqualTo(Secret);
            }

            app.Services.GetRequiredService<TracerProvider>().ForceFlush();
            var exports = string.Concat(recorder.Requests.Where(item => item.Path == "/v1/traces").Select(item => item.Body));
            await Assert.That(exports).Contains("kijk-api");
            await Assert.That(exports).DoesNotContain("railway-api-test");
            // The version stays the release; Railway's deployment id is its own attribute.
            await Assert.That(exports).DoesNotContain("railway-version-test");
            await Assert.That(exports).Contains("deployment.id");
            await Assert.That(exports).Contains("railway-deployment-test");
            await Assert.That(exports).Contains("Npgsql");
            await Assert.That(exports).Contains("postgresql");
            await Assert.That(exports).Contains("test-database");
            await Assert.That(exports).DoesNotContain(Secret);
        }
        finally
        {
            foreach (var item in previous)
            {
                Environment.SetEnvironmentVariable(item.Key, item.Value);
            }
        }
    }

    [Test]
    [Arguments("0", true, false)]
    [Arguments("1", false, false)]
    [Arguments("1", true, true)]
    public async Task RailwayRespectsConfiguredSamplingAndRemoteParent(string rate, bool parentRecorded, bool expectedExport)
    {
        await using var recorder = Recorder.Start();
        var configuration = new Dictionary<string, string?>
        {
            ["OTEL_EXPORTER_OTLP_ENDPOINT"] = recorder.BaseAddress.ToString(),
            ["Telemetry:TracesSampleRate"] = rate
        };
        await using var app = await StartAsync(recorder, configuration);
        var parent = new ActivityContext(ActivityTraceId.CreateRandom(), ActivitySpanId.CreateRandom(),
            parentRecorded ? ActivityTraceFlags.Recorded : ActivityTraceFlags.None, isRemote: true);
        using (var source = new ActivitySource("Wolverine"))
        {
            using var span = source.StartActivity("sampling-test", ActivityKind.Internal, parent);
        }

        app.Services.GetRequiredService<TracerProvider>().ForceFlush();

        await Assert.That(recorder.Requests.Any(request => request.Body.Contains("sampling-test", StringComparison.Ordinal)))
            .IsEqualTo(expectedExport);
    }

    private static async Task<WebApplication> StartAsync(Recorder recorder, Dictionary<string, string?>? railway = null)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = "Testing" });
        builder.Configuration.Sources.Clear();
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Sentry:Dsn"] = new UriBuilder(recorder.BaseAddress) { UserName = "publickey", Path = "/2" }.Uri.ToString(),
            ["PostHog:ProjectToken"] = "phc_test",
            ["PostHog:HostUrl"] = recorder.BaseAddress.ToString(),
            ["PostHog:SecretApiKey"] = "phs_test",
            ["Telemetry:TracesSampleRate"] = "1"
        });
        if (railway is not null)
        {
            builder.Configuration.AddInMemoryCollection(railway);
            builder.Configuration["Sentry:Dsn"] = null;
            builder.Configuration["PostHog:ProjectToken"] = null;
        }
        builder.WebHost.UseKestrel(options => options.Listen(IPAddress.Loopback, 0));
        builder.AddTelemetryTracking();
        builder.Services.AddOptions<TelemetryOptions>().Bind(builder.Configuration.GetSection(TelemetryOptions.SectionName));
        builder.Services.Configure<PostHogOptions>(builder.Configuration.GetSection("PostHog"));
        builder.Services.AddOptions<FeatureFlagsOptions>().Bind(builder.Configuration.GetSection(FeatureFlagsOptions.SectionName));
        builder.Services.AddTelemetry(builder.Configuration).AddFeatureFlags();
        builder.Services.Configure<OtlpExporterOptions>("railway", options =>
        {
            options.Endpoint = new Uri(recorder.BaseAddress, "v1/traces");
            options.Protocol = OtlpExportProtocol.HttpProtobuf;
        });

        var app = builder.Build();
        await app.StartAsync();
        return app;
    }

    /// <summary>Records every request sent to the configured telemetry hosts and answers it locally.</summary>
    internal sealed class Recorder : IAsyncDisposable
    {
        private readonly HttpListener listener = new();
        private readonly Task loop;

        private Recorder(int port)
        {
            BaseAddress = new UriBuilder(Uri.UriSchemeHttp, IPAddress.Loopback.ToString(), port).Uri;
            listener.Prefixes.Add(BaseAddress.ToString());
            listener.Start();
            loop = Task.Run(ListenAsync);
        }

        public Uri BaseAddress { get; }

        public List<(string Path, string Query, Dictionary<string, string> Headers, string Body)> Requests { get; } = [];

        public static Recorder Start()
        {
            using var probe = new TcpListener(IPAddress.Loopback, 0);
            probe.Start();
            var port = ((IPEndPoint)probe.LocalEndpoint).Port;
            probe.Stop();
            return new(port);
        }

        public async ValueTask DisposeAsync()
        {
            listener.Stop();
            await loop.ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing);
            listener.Close();
        }

        private async Task ListenAsync()
        {
            while (listener.IsListening)
            {
                var context = await listener.GetContextAsync();
                using var body = new MemoryStream();
                await context.Request.InputStream.CopyToAsync(body);
                var headers = context.Request.Headers.AllKeys.OfType<string>().ToDictionary(key => key.ToLowerInvariant(), key => context.Request.Headers[key] ?? string.Empty);
                lock (Requests)
                {
                    Requests.Add((context.Request.Url!.AbsolutePath, context.Request.Url.Query, headers, Encoding.UTF8.GetString(body.ToArray())));
                }

                var answer = context.Request.Url.AbsolutePath == "/flags/definitions"
                    ? """{ "flags": [{ "key": "finances", "active": true, "filters": { "groups": [{ "properties": [], "rollout_percentage": 100 }] } }] }"""
                    : "{}";
                context.Response.ContentType = "application/json";
                await context.Response.OutputStream.WriteAsync(Encoding.UTF8.GetBytes(answer));
                context.Response.Close();
            }
        }
    }
}
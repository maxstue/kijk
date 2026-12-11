using System.Collections.Concurrent;
using System.Diagnostics;
using Kijk.Domain.Entities;
using Kijk.Infrastructure.Spaces;
using Kijk.IntegrationTests.Http;
using Kijk.IntegrationTests.Persistence;
using Kijk.Shared;
using Microsoft.Extensions.DependencyInjection;
using OpenTelemetry;
using OpenTelemetry.Exporter;
using OpenTelemetry.Trace;
using Wolverine.Tracking;

namespace Kijk.IntegrationTests.Telemetry;

// Runs the API with Wolverine in its production durability mode and tracing on. Wolverine polls PostgreSQL in the
// background; those queries must not become traces of their own, while requests and handlers stay traced.
[NotInParallel]
public class BackgroundPollingTracingTests
{
    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task AnIdleApiPollsWithoutExportingSpans()
    {
        await using var receiver = TelemetryWiringTests.Recorder.Start();
        var spans = new Collector();
        await using var host = await StartAsync(spans, receiver.BaseAddress);

        // Long enough for several polling rounds of the durability agent.
        await Task.Delay(TimeSpan.FromSeconds(15));
        host.Host.Services.GetRequiredService<TracerProvider>().ForceFlush();

        await Assert.That(spans.RootDatabaseSpans).IsGreaterThan(0);
        await Assert.That(receiver.Requests).IsEmpty();
        await Assert.That(spans.GetSpans().Select(span => $"{span.Source.Name}: {span.DisplayName}")).IsEmpty();
    }

    [Test]
    public async Task ARequestWithRemoteParentKeepsItsDatabaseSpansInItsTrace()
    {
        await using var receiver = TelemetryWiringTests.Recorder.Start();
        var spans = new Collector();
        await using var host = await StartAsync(spans, receiver.BaseAddress);
        await using (var dbContext = PostgreSqlTestDatabase.CreateDbContext())
        {
            var user = User.Init("user_tracing", "Tracing", null);
            user.AssignTag(42);
            user.CompleteOnboarding("Tracing", AnalyticsConsent.Declined, DateTime.UtcNow);
            dbContext.Users.Add(user);
            await dbContext.SaveChangesAsync();
        }

        var bff = ActivityTraceId.CreateRandom();

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/users/me/guide");
        request.Headers.Add("traceparent", $"00-{bff}-{ActivitySpanId.CreateRandom()}-01");
        // The test client runs in the API's process; in production the BFF is a separate service.
        using (SuppressInstrumentationScope.Begin())
        {
            using var response = await host.Client.SendAsync(request);
            response.EnsureSuccessStatusCode();
        }

        host.Host.Services.GetRequiredService<TracerProvider>().ForceFlush();

        var server = spans.GetSpans().Single(span => span.Kind == ActivityKind.Server);
        var queries = spans.GetSpans().Where(span => span.Source.Name == "Npgsql").ToArray();
        await Assert.That(server.TraceId).IsEqualTo(bff);
        await Assert.That(queries).IsNotEmpty();
        await Assert.That(queries.All(query => query.TraceId == bff)).IsTrue();
    }

    [Test]
    public async Task AMessageHandlerIsTracedWithItsDatabaseSpans()
    {
        await using var receiver = TelemetryWiringTests.Recorder.Start();
        var spans = new Collector();
        await using var host = await StartAsync(spans, receiver.BaseAddress);

        await host.Host.TrackActivity().Timeout(TimeSpan.FromSeconds(30))
            .ExecuteAndWaitAsync(context => context.PublishAsync(new CleanupInvitations()));
        host.Host.Services.GetRequiredService<TracerProvider>().ForceFlush();

        var handler = spans.GetSpans().Single(span => span.Source.Name == "Wolverine" && span.DisplayName == typeof(CleanupInvitations).FullName);
        await Assert.That(spans.GetSpans().Any(span => span.Source.Name == "Npgsql" && span.ParentSpanId == handler.SpanId)).IsTrue();
    }

    private static Task<SpaceApiHost> StartAsync(Collector spans, Uri endpoint)
    {
        // The test runner wraps each test in its own activity. Without clearing it, the host's background loops would
        // inherit it as their parent, unlike in production where the host starts without one.
        Activity.Current = null;
        return SpaceApiHost.StartAsync(
            "user_tracing",
            jobsEnabled: true,
            configureServices: services =>
            {
                services.ConfigureOpenTelemetryTracerProvider(tracing => tracing.AddProcessor(spans));
                services.Configure<OtlpExporterOptions>("railway", options =>
                {
                    options.Endpoint = new Uri(endpoint, "v1/traces");
                    options.Protocol = OtlpExportProtocol.HttpProtobuf;
                });
            },
            configuration: new Dictionary<string, string?>
            {
                ["OTEL_EXPORTER_OTLP_ENDPOINT"] = endpoint.ToString(),
                ["OTEL_EXPORTER_OTLP_PROTOCOL"] = "http/protobuf",
                ["Telemetry:TracesSampleRate"] = "1",
                ["Jobs:DurabilityMode"] = "Balanced"
            });
    }

    /// <summary>Observes database polling and collects spans that remain exportable.</summary>
    private sealed class Collector : BaseProcessor<Activity>
    {
        private readonly ConcurrentQueue<Activity> _items = new();

        private int _rootDatabaseSpans;

        internal int RootDatabaseSpans => Volatile.Read(ref _rootDatabaseSpans);

        internal Activity[] GetSpans() => [.. _items];

        public override void OnEnd(Activity data)
        {
            if (data.Source.Name == "Npgsql" && data.ParentSpanId == default)
            {
                Interlocked.Increment(ref _rootDatabaseSpans);
            }

            if (data.Recorded)
            {
                _items.Enqueue(data);
            }
        }
    }
}
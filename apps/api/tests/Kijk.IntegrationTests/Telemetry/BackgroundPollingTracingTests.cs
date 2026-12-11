using System.Collections.Concurrent;
using System.Diagnostics;
using Kijk.Infrastructure.Spaces;
using Kijk.IntegrationTests.Http;
using Kijk.IntegrationTests.Persistence;
using Microsoft.Extensions.DependencyInjection;
using OpenTelemetry;
using OpenTelemetry.Trace;
using Wolverine.Tracking;

namespace Kijk.IntegrationTests.Telemetry;

// Runs the API with Wolverine in its production durability mode and tracing on. Wolverine polls PostgreSQL in the
// background; those queries must not become traces of their own, while requests and handlers stay traced.
[NotInParallel]
public class BackgroundPollingTracingTests
{
    private static readonly Dictionary<string, string?> Tracing = new()
    {
        // Any OTLP endpoint turns tracing on; nothing listens there, the collector below sees the spans.
        ["OTEL_EXPORTER_OTLP_ENDPOINT"] = "http://127.0.0.1:9",
        ["Telemetry:TracesSampleRate"] = "1",
        ["Jobs:DurabilityMode"] = "Balanced"
    };

    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task AnIdleApiExportsNoSpans()
    {
        var spans = new Collector();
        await using var host = await StartAsync(spans);

        // Long enough for several polling rounds of the durability agent.
        await Task.Delay(TimeSpan.FromSeconds(15));
        host.Host.Services.GetRequiredService<TracerProvider>().ForceFlush();

        await Assert.That(spans.Items.Select(span => $"{span.Source.Name}: {span.DisplayName}")).IsEmpty();
    }

    [Test]
    public async Task ARequestFromTheBffKeepsItsDatabaseSpansInItsTrace()
    {
        var spans = new Collector();
        await using var host = await StartAsync(spans);
        var bff = ActivityTraceId.CreateRandom();

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/users/me");
        request.Headers.Add("traceparent", $"00-{bff}-{ActivitySpanId.CreateRandom()}-01");
        // The test client runs in the API's process; in production the BFF is a separate service.
        using (SuppressInstrumentationScope.Begin())
        {
            using var response = await host.Client.SendAsync(request);
        }

        host.Host.Services.GetRequiredService<TracerProvider>().ForceFlush();

        var server = spans.Items.Single(span => span.Kind == ActivityKind.Server);
        var queries = spans.Items.Where(span => span.Source.Name == "Npgsql").ToArray();
        await Assert.That(server.TraceId).IsEqualTo(bff);
        await Assert.That(queries).IsNotEmpty();
        await Assert.That(queries.All(query => query.TraceId == bff)).IsTrue();
    }

    [Test]
    public async Task AMessageHandlerIsTracedWithItsDatabaseSpans()
    {
        var spans = new Collector();
        await using var host = await StartAsync(spans);

        await host.Host.TrackActivity().Timeout(TimeSpan.FromSeconds(30))
            .ExecuteAndWaitAsync(context => context.PublishAsync(new CleanupInvitations()));
        host.Host.Services.GetRequiredService<TracerProvider>().ForceFlush();

        var handler = spans.Items.Single(span => span.Source.Name == "Wolverine" && span.DisplayName == typeof(CleanupInvitations).FullName);
        await Assert.That(spans.Items.Any(span => span.Source.Name == "Npgsql" && span.ParentSpanId == handler.SpanId)).IsTrue();
    }

    private static Task<SpaceApiHost> StartAsync(Collector spans)
    {
        // The test runner wraps each test in its own activity. Without clearing it, the host's background loops would
        // inherit it as their parent, unlike in production where the host starts without one.
        Activity.Current = null;
        return SpaceApiHost.StartAsync(
            "user_tracing",
            jobsEnabled: true,
            configureServices: services => services.ConfigureOpenTelemetryTracerProvider(tracing => tracing.AddProcessor(spans)),
            configuration: Tracing);
    }

    /// <summary>Records the spans that the configured sampler lets through.</summary>
    private sealed class Collector : BaseProcessor<Activity>
    {
        private readonly ConcurrentQueue<Activity> _items = new();

        internal Activity[] Items => [.. _items];

        public override void OnEnd(Activity data)
        {
            if (data.Recorded)
            {
                _items.Enqueue(data);
            }
        }
    }
}
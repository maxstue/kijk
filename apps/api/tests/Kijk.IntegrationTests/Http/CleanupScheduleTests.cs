using Kijk.Infrastructure.Imports;
using Kijk.Infrastructure.Jobs;
using Kijk.Infrastructure.Spaces;
using Kijk.IntegrationTests.Persistence;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Npgsql;
using Wolverine.Tracking;

namespace Kijk.IntegrationTests.Http;

// The cleanups run as Wolverine messages that CleanupScheduler queues hourly. Their effect through the durable queue is tested in
// SpaceInvitationHttpTests and ImportHttpTests; this class checks the schedules and the error handling.
[NotInParallel]
public class CleanupScheduleTests
{
    // A null value removes the test host's override, so the production default applies.
    private static readonly Dictionary<string, string?> ProductionDefault = new() { ["Jobs:CleanupSchedulesEnabled"] = null };

    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    // Also empties the Wolverine schema, so cleanups queued here cannot run in a later test.
    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task CleanupsAreQueuedHourlyByDefault()
    {
        await using var host = await SpaceApiHost.StartAsync("user_cleanup", jobsEnabled: true, configuration: ProductionDefault);
        var scheduler = host.Host.Services.GetServices<IHostedService>().OfType<CleanupScheduler>().Single();

        // The scheduler also queues both cleanups when the host starts; tracking only sees a run it triggers itself.
        var session = await host.Host.TrackActivity().Timeout(TimeSpan.FromSeconds(30))
            .ExecuteAndWaitAsync(_ => scheduler.QueueAsync(CancellationToken.None));

        var handled = session.Executed.MessagesOf<object>().Select(message => message.GetType()).ToList();
        await Assert.That(handled).Contains(typeof(CleanupInvitations)).And.Contains(typeof(CleanupImports));
        await Assert.That(CleanupScheduler.Interval).IsEqualTo(TimeSpan.FromHours(1));
    }

    [Test]
    public async Task TestHostsDoNotScheduleCleanups()
    {
        await using var host = await SpaceApiHost.StartAsync("user_cleanup", jobsEnabled: true);

        await Assert.That(host.Host.Services.GetServices<IHostedService>().OfType<CleanupScheduler>()).IsEmpty();
    }

    [Test]
    public async Task FailedCleanupsAreDiscardedInsteadOfRetriedOrDeadLettered()
    {
        // NpgsqlException also has a global retry rule; the cleanup rule must win over it.
        await using var host = await SpaceApiHost.StartAsync(
            "user_cleanup",
            jobsEnabled: true,
            configureServices: services => services.AddSingleton<TimeProvider, FailingTimeProvider>());

        var session = await host.Host.TrackActivity()
            .DoNotAssertOnExceptionsDetected()
            .Timeout(TimeSpan.FromSeconds(15))
            .ExecuteAndWaitAsync(context => context.PublishAsync(new CleanupInvitations()));

        await Assert.That(session.Discarded.Envelopes().Count()).IsEqualTo(1);
        await Assert.That(session.MovedToErrorQueue.Envelopes().Count()).IsEqualTo(0);
    }

    private sealed class FailingTimeProvider : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => throw new NpgsqlException("Simulated database failure");
    }
}
using Kijk.Infrastructure.Imports;
using Kijk.Infrastructure.Spaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Wolverine;

namespace Kijk.Infrastructure.Jobs;

/// <summary>
/// Queues the cleanups when the API starts and every hour while it runs. Wolverine's recurring schedules would do the
/// same, but their agent reads the schedule table every 30 seconds, and that traffic keeps the Railway service from
/// sleeping. A sleeping API runs no cleanup; it catches up when it wakes, because each cleanup deletes everything that
/// is due by then. Several replicas would each queue the cleanups, which only repeats the same deletions.
/// </summary>
internal sealed partial class CleanupScheduler(IServiceScopeFactory scopes, TimeProvider timeProvider, ILogger<CleanupScheduler> logger)
    : BackgroundService
{
    /// <summary>The time between two runs while the API stays awake.</summary>
    internal static readonly TimeSpan Interval = TimeSpan.FromHours(1);

    /// <summary>Queues both cleanups on the durable local queue.</summary>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>A task that completes when both messages are stored.</returns>
    internal async Task QueueAsync(CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var bus = scope.ServiceProvider.GetRequiredService<IMessageBus>();
        cancellationToken.ThrowIfCancellationRequested();
        await bus.PublishAsync(new CleanupInvitations());
        await bus.PublishAsync(new CleanupImports());
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Lets the host finish starting, so Wolverine's queues are ready before the first run.
        await Task.Yield();
        using var timer = new PeriodicTimer(Interval, timeProvider);
        do
        {
            try
            {
                await QueueAsync(stoppingToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException and not OutOfMemoryException)
            {
                // The next run deletes the same data, so a failure must not stop the loop.
                LogQueueFailed(logger, exception.GetType().Name);
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Queuing the cleanups failed with {ExceptionType}")]
    private static partial void LogQueueFailed(ILogger logger, string exceptionType);
}
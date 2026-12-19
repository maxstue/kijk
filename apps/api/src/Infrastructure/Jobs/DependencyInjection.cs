using JasperFx.CodeGeneration.Model;
using Kijk.Application.Shared.Jobs;
using Kijk.Infrastructure.Configuration;
using Kijk.Infrastructure.Imports;
using Kijk.Infrastructure.Notifications;
using Kijk.Infrastructure.Spaces;
using Kijk.Infrastructure.Users.Delete;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Npgsql;
using Wolverine;
using Wolverine.EntityFrameworkCore;
using Wolverine.ErrorHandling;
using Wolverine.Postgresql;

namespace Kijk.Infrastructure.Jobs;

/// <summary>Registers shared durable background-job infrastructure and the feature message handlers.</summary>
public static class JobsDependencyInjection
{
    private const string WolverineSchema = "wolverine";

    /// <summary>The environment of the integration-test hosts, which turn the cleanup schedules off on purpose.</summary>
    internal const string TestingEnvironment = "Testing";

    /// <summary>Registers the durable queue and its workers, except during build-time OpenAPI generation.</summary>
    /// <param name="services">The service collection.</param>
    /// <param name="configuration">The application configuration.</param>
    /// <returns>The service collection.</returns>
    public static IServiceCollection AddBackgroundJobs(this IServiceCollection services, IConfiguration configuration)
    {
        if (ConfigurationDependencyInjection.IsGeneratingOpenApiDocument)
        {
            return services;
        }

        services.AddWolverineExtension<JobOptionsExtension>();
        var connectionString = configuration.GetConnectionString("DefaultConnection")
                               ?? throw new InvalidOperationException("The connection string 'DefaultConnection' is missing");
        // Hosted services cannot be added from an extension that reads IOptions. Only the flag is read here; the rest of
        // the section keeps its validated options path.
        var schedulesEnabled = configuration.GetValue<bool?>(
            $"{JobsOptions.SectionName}:{nameof(JobsOptions.CleanupSchedulesEnabled)}") ?? true;
        services.AddWolverine(options =>
        {
            options.ApplicationAssembly = typeof(JobsDependencyInjection).Assembly;
            // Handler dependencies such as IAppDbContext are registered with factories, so Wolverine resolves them
            // from the message's service scope instead of constructing them inline.
            options.ServiceLocationPolicy = ServiceLocationPolicy.AlwaysAllowed;
            // Service-location code uses these types even when discovery does not see a direct handler dependency.
            options.CodeGeneration.ReferenceAssembly(typeof(IServiceScopeFactory).Assembly);
            options.Discovery.DisableConventionalDiscovery()
                .IncludeType(typeof(ImportMessageHandler))
                .IncludeType(typeof(DeleteUserAccountMessageHandler))
                .IncludeType(typeof(CleanupInvitationsMessageHandler))
                .IncludeType(typeof(InboxNotificationMessageHandler))
                .IncludeType(typeof(InvitationMessageHandler))
                .IncludeType(typeof(CleanupImportsMessageHandler));
            options.PersistMessagesWithPostgresql(connectionString, WolverineSchema);
            options.UseEntityFrameworkCoreTransactions();
            options.Policies.UseDurableLocalQueues();
            options.Policies.Add<CleanupFailurePolicy>();
            options.OnException<NpgsqlException>().RetryWithCooldown(
                TimeSpan.FromSeconds(1),
                TimeSpan.FromSeconds(10),
                TimeSpan.FromSeconds(60));
            // Calls to the authentication provider when deleting an account can fail temporarily.
            options.OnException<HttpRequestException>().RetryWithCooldown(
                TimeSpan.FromSeconds(5),
                TimeSpan.FromSeconds(30),
                TimeSpan.FromMinutes(2));
        });
        services.AddScoped<IJobQueue, WolverineJobQueue>();
        if (schedulesEnabled)
        {
            // Registered after Wolverine, so its queues are started before the first cleanup is queued.
            services.AddHostedService<CleanupScheduler>();
        }

        return services;
    }

    /// <summary>Applies <see cref="JobsOptions" /> and warns when the cleanups are not scheduled outside the tests.</summary>
    internal sealed class JobOptionsExtension(IOptions<JobsOptions> jobs, IHostEnvironment environment, ILogger<JobOptionsExtension> logger)
        : IWolverineExtension
    {
        public void Configure(WolverineOptions options)
        {
            var durability = options.Durability;
            durability.Mode = jobs.Value.DurabilityMode;
            // The node assignment health check would otherwise start a trace each time it runs.
            durability.NodeAssignmentHealthCheckTracingEnabled = false;

            // Every database query counts as outbound traffic and keeps the Railway service awake. Wolverine's loops
            // default to intervals of a few seconds, so they all wait the configured interval instead.
            var interval = jobs.Value.PollingInterval;
            durability.ScheduledJobPollingTime = interval;
            durability.HealthCheckPollingTime = interval;
            durability.HandledMessageCleanupPollingTime = interval;
            durability.OrphanedMessageSweepPollingTime = interval;
            durability.DeduplicationCleanupPollingTime = interval;
            durability.NodeReassignmentPollingTime = interval;
            durability.CheckAssignmentPeriod = interval;
            // A node whose heartbeat is older than this counts as gone; it must outlast the slower health check.
            durability.StaleNodeTimeout = Max(durability.StaleNodeTimeout, interval * 3);
            // The persisted message counts are only metrics, and their poll would run every few seconds.
            durability.DurabilityMetricsEnabled = false;
            if (!jobs.Value.CleanupSchedulesEnabled && !environment.IsEnvironment(TestingEnvironment))
            {
                logger.LogWarning(
                    "Cleanup schedules are disabled: closed invitations and expired import files are not deleted");
            }
        }

        private static TimeSpan Max(TimeSpan left, TimeSpan right) => left > right ? left : right;
    }
}
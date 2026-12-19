using System.ComponentModel.DataAnnotations;
using Kijk.Infrastructure.Configuration;
using Wolverine;

namespace Kijk.Infrastructure.Jobs;

/// <summary>
/// Settings of the background job processing.
/// </summary>
public sealed class JobsOptions
{
    /// <summary>Gets the configuration section name.</summary>
    public static string SectionName => "Jobs";

    /// <summary>
    /// Gets or sets how Wolverine coordinates durable messages between nodes. The API runs as a single replica, so
    /// <see cref="DurabilityMode.Solo" /> skips the node heartbeats and leader election of
    /// <see cref="DurabilityMode.Balanced" />, which only multiple replicas need.
    /// </summary>
    [EnumDataType(typeof(DurabilityMode))]
    public DurabilityMode DurabilityMode { get; set; } = DurabilityMode.Solo;

    /// <summary>
    /// Gets or sets how often Wolverine's background loops query the database: scheduled messages, recovery of
    /// orphaned or stale messages, cleanup of handled messages and the node health check. Railway puts the API to
    /// sleep only after several minutes without outbound traffic, so this must stay well above five minutes.
    /// Messages queued by a request are processed immediately; the interval only delays recovery after a crash and
    /// the start of a due hourly cleanup.
    /// </summary>
    [PositiveTimeSpan]
    public TimeSpan PollingInterval { get; set; } = TimeSpan.FromMinutes(15);

    /// <summary>
    /// Gets or sets whether the hourly cleanups are scheduled. Only integration tests turn this off, so no occurrence
    /// runs while a test is checking data that a cleanup would delete; elsewhere the API logs a warning.
    /// </summary>
    public bool CleanupSchedulesEnabled { get; set; } = true;
}
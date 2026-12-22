using Kijk.Shared;

namespace Kijk.Domain.Entities;

/// <summary>
/// A copy of all data a user may see, requested by that user. The encrypted archive only exists from the end of the
/// background job until <see cref="ExpiresAt" />. A user has at most one open export.
/// </summary>
public sealed class DataExport : BaseEntity
{
    /// <summary>How long a finished export can be downloaded before it is deleted.</summary>
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);

    /// <summary>
    /// How long an export may stay open. The job takes seconds; one that is still open after this time was lost and
    /// would otherwise block every new export of the user.
    /// </summary>
    public static readonly TimeSpan OpenLifetime = TimeSpan.FromHours(1);

    /// <summary>Gets the state of the export.</summary>
    public DataExportStatus Status { get; private set; }

    /// <summary>Gets the encrypted ZIP archive, or <see langword="null" /> until the export is ready.</summary>
    public byte[]? Content { get; private set; }

    /// <summary>Gets when the export is deleted (UTC).</summary>
    public DateTime ExpiresAt { get; private set; }

    /// <summary>Gets when the export became ready or failed (UTC).</summary>
    public DateTime? CompletedAt { get; private set; }

    /// <summary>Gets the concurrency token, so a job that runs twice cannot overwrite a finished export.</summary>
    public uint Version { get; init; }

    /// <summary>Gets the id of <see cref="User" />.</summary>
    public Guid UserId { get; init; }

    /// <summary>Gets the user who requested the export and the only one who can download it.</summary>
    public User? User { get; init; }

    /// <summary>Creates a requested export.</summary>
    /// <param name="userId">The requesting user.</param>
    /// <param name="utcNow">The current time.</param>
    /// <returns>The new export.</returns>
    public static DataExport Create(Guid userId, DateTime utcNow) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            UserId = userId,
            Status = DataExportStatus.Pending,
            CreatedAt = utcNow,
            ExpiresAt = utcNow.Add(Lifetime)
        };

    /// <summary>Marks the start of the job. A job that was interrupted starts again.</summary>
    /// <returns><see langword="true" /> if the export is still open.</returns>
    public bool Start()
    {
        if (Status is not (DataExportStatus.Pending or DataExportStatus.Running))
        {
            return false;
        }

        Status = DataExportStatus.Running;
        return true;
    }

    /// <summary>Stores the finished archive.</summary>
    /// <param name="encryptedContent">The encrypted ZIP archive.</param>
    /// <param name="utcNow">The current time.</param>
    public void Complete(byte[] encryptedContent, DateTime utcNow)
    {
        Status = DataExportStatus.Ready;
        Content = encryptedContent;
        CompletedAt = utcNow;
        ExpiresAt = utcNow.Add(Lifetime);
    }
}
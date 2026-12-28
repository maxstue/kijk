using Kijk.Shared;

namespace Kijk.Domain.Entities;

/// <summary>
/// Represents a limit that should not be exceeded per space for a specific resource, optionally in one room, and period.
/// </summary>
public sealed class Limit : BaseEntity
{
    /// <summary>Gets or sets the display name of the limit.</summary>
    public required string Name { get; set; }
    /// <summary>Gets or sets an optional description.</summary>
    public string? Description { get; set; }

    /// <summary>
    /// The amount that should not be exceeded within the period.
    /// </summary>
    public required decimal Threshold { get; set; }

    /// <summary>
    /// The period of the limit.
    /// </summary>
    public required Period Period { get; set; }

    /// <summary>
    /// Indicates if the limit is active.
    /// </summary>
    public required bool Active { get; set; }

    /// <summary>
    /// UTC timestamp of the last recorded transition to a reached active limit.
    /// Null when no occurrence has been recorded.
    /// </summary>
    public DateTime? LastOccurrence { get; private set; }

    /// <summary>
    /// Records a new occurrence without overwriting the date while the limit remains reached.
    /// </summary>
    /// <returns>Whether the active limit has just been reached.</returns>
    public bool RecordOccurrence(bool wasReached, bool isReached, DateTime utcNow)
    {
        if (!Active || wasReached || !isReached)
        {
            return false;
        }

        LastOccurrence = utcNow;
        return true;
    }

    /// <summary>Gets or sets the id of <see cref="Resource" />.</summary>
    public Guid ResourceId { get; set; }
    /// <summary>
    /// The resource that the limit is for.
    /// </summary>
    public required Resource Resource { get; set; }

    /// <summary>
    /// The room whose meters the limit covers, or <see langword="null" /> for all meters of the resource. It refers to
    /// <see cref="Meter.Room" /> by name.
    /// </summary>
    public string? Room { get; set; }

    /// <summary>Gets or sets the id of <see cref="CreatedBy" />.</summary>
    public Guid CreatedById { get; set; }
    /// <summary>
    /// The user that created the limit.
    /// </summary>
    public required User CreatedBy { get; set; }

    /// <summary>Gets or sets the id of <see cref="Space" />.</summary>
    public Guid SpaceId { get; set; }
    /// <summary>
    /// The space that the limit is for.
    /// </summary>
    public required Space Space { get; set; }

    /// <summary>
    /// Creates a consumption limit for a space resource.
    /// </summary>
    public static Limit Create(
        LimitSettings settings,
        Resource resource,
        User createdBy,
        Space space) =>
        new()
        {
            Name = settings.Name,
            Description = settings.Description,
            Threshold = settings.Threshold,
            Period = settings.Period,
            Active = settings.Active,
            Room = settings.Room,
            ResourceId = resource.Id,
            Resource = resource,
            CreatedBy = createdBy,
            Space = space
        };

    /// <summary>
    /// Updates the editable properties of the consumption limit.
    /// </summary>
    public void Update(LimitSettings settings)
    {
        Name = settings.Name;
        Description = settings.Description;
        Threshold = settings.Threshold;
        Period = settings.Period;
        Active = settings.Active;
        Room = settings.Room;
    }

    /// <summary>Whether the consumption of a meter counts towards the limit.</summary>
    /// <param name="resourceId">The resource of the meter.</param>
    /// <param name="room">The room of the meter, if any.</param>
    /// <returns><see langword="true" /> when the limit covers the meter.</returns>
    public bool Covers(Guid resourceId, string? room) =>
        ResourceId == resourceId && (Room is null || string.Equals(Room, room, StringComparison.OrdinalIgnoreCase));
}

/// <summary>
/// Defines the editable settings of a consumption limit.
/// </summary>
public sealed record LimitSettings(
    string Name,
    string? Description,
    decimal Threshold,
    Period Period,
    bool Active,
    string? Room = null);
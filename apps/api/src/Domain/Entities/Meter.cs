using Kijk.Shared;

namespace Kijk.Domain.Entities;

/// <summary>
/// A meter that measures one resource in a space. A space can have several meters for the same resource, for example
/// for cold and warm water in different rooms. Every <see cref="Consumption" /> belongs to exactly one meter, and
/// readings are only compared within a meter. Space and resource never change.
/// <para>
/// A resource with a single meter needs no name for it. Replacing the device keeps the meter: its next reading starts a
/// new segment (<see cref="Consumption.StartsNewMeterSegment" />).
/// </para>
/// </summary>
public sealed class Meter : BaseEntity
{
    /// <summary>The maximum length of a name.</summary>
    public const int NameMaximumLength = 50;

    /// <summary>The maximum length of a room.</summary>
    public const int RoomMaximumLength = 50;

    private Meter()
    {
    }

    /// <summary>Gets the display name, or <see langword="null" /> for the meter that was created automatically.</summary>
    public string? Name { get; private set; }

    /// <summary>Gets the room, which groups meters that belong together, or <see langword="null" />.</summary>
    public string? Room { get; private set; }

    /// <summary>Gets whether the meter takes no new entries. Its existing entries stay and can be corrected.</summary>
    public bool IsArchived { get; private set; }

    /// <summary>Gets the id of <see cref="Space" />.</summary>
    public Guid SpaceId { get; private set; }

    /// <summary>Gets the owning space.</summary>
    public Space Space { get; private set; } = null!;

    /// <summary>Gets the id of <see cref="Resource" />.</summary>
    public Guid ResourceId { get; private set; }

    /// <summary>Gets the measured resource: a resource of the space or a global system resource.</summary>
    public Resource Resource { get; private set; } = null!;

    /// <summary>Creates an active meter.</summary>
    /// <param name="space">The owning space.</param>
    /// <param name="resource">A resource that is available in the space.</param>
    /// <param name="name">An optional display name.</param>
    /// <param name="room">An optional room.</param>
    /// <returns>The new meter.</returns>
    public static Meter Create(Space space, Resource resource, string? name = null, string? room = null)
    {
        var meter = new Meter { Space = space, SpaceId = space.Id, Resource = resource, ResourceId = resource.Id };
        meter.Update(name, room, isArchived: false);
        return meter;
    }

    /// <summary>Changes the meter; blank texts become <see langword="null" />.</summary>
    /// <param name="name">The display name.</param>
    /// <param name="room">The room.</param>
    /// <param name="isArchived">Whether the meter takes no new entries.</param>
    public void Update(string? name, string? room, bool isArchived)
    {
        Name = Normalize(name);
        Room = Normalize(room);
        IsArchived = isArchived;
    }

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
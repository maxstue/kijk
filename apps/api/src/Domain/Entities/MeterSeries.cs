using Kijk.Shared;

namespace Kijk.Domain.Entities;

/// <summary>
/// An independent series of measurements of one resource, usually one meter. A space can have several series for the
/// same resource, for example one per residence. Every <see cref="Consumption" /> belongs to exactly one series.
/// <para>
/// A series without a <see cref="Residence" /> makes no statement about where it was measured. The default series of a
/// resource takes entries that name no series. Space and resource never change.
/// </para>
/// </summary>
public sealed class MeterSeries : BaseEntity
{
    /// <summary>The maximum length of a name.</summary>
    public const int NameMaximumLength = 100;

    private MeterSeries()
    {
    }

    /// <summary>Gets the display name, or <see langword="null" /> when the name of the resource is enough.</summary>
    public string? Name { get; private set; }

    /// <summary>Gets whether entries that name no series belong here. A space has at most one per resource.</summary>
    public bool IsDefault { get; private set; }

    /// <summary>Gets when the series itself was closed (UTC), independent of its residence.</summary>
    public DateTime? ClosedAt { get; private set; }

    /// <summary>Gets the id of <see cref="Space" />.</summary>
    public Guid SpaceId { get; private set; }

    /// <summary>Gets the owning space.</summary>
    public Space Space { get; private set; } = null!;

    /// <summary>Gets the id of <see cref="Resource" />.</summary>
    public Guid ResourceId { get; private set; }

    /// <summary>Gets the measured resource: a resource of the space or a global system resource.</summary>
    public Resource Resource { get; private set; } = null!;

    /// <summary>Gets the id of <see cref="Residence" />.</summary>
    public Guid? ResidenceId { get; private set; }

    /// <summary>Gets the residence the series belongs to, or <see langword="null" /> when it is not assigned.</summary>
    public Residence? Residence { get; private set; }

    /// <summary>Gets whether the series is archived, by itself or with its residence. Load the residence first.</summary>
    public bool IsArchived => ClosedAt is not null || Residence is { IsClosed: true };

    /// <summary>Creates an open series.</summary>
    /// <param name="space">The owning space.</param>
    /// <param name="resource">A resource of the space or a global system resource.</param>
    /// <param name="name">An optional display name.</param>
    /// <param name="residence">An open residence of the same space, if known.</param>
    /// <param name="isDefault">Whether entries that name no series belong here.</param>
    /// <returns>The series, or an error when the parts do not belong together.</returns>
    public static Result<MeterSeries> Create(
        Space space,
        Resource resource,
        string? name = null,
        Residence? residence = null,
        bool isDefault = false)
    {
        var isGlobal = resource is { SpaceId: null, Space: null };
        if (!isGlobal && !IsSame(space, resource.Space, resource.SpaceId))
        {
            return Error.Validation("The resource belongs to another space");
        }

        if (residence is not null && !IsSame(space, residence.Space, residence.SpaceId))
        {
            return Error.Validation("The residence belongs to another space");
        }

        if (residence is { IsClosed: true })
        {
            return Error.Conflict("The residence is closed");
        }

        var trimmed = string.IsNullOrWhiteSpace(name) ? null : name.Trim();
        if (trimmed?.Length > NameMaximumLength)
        {
            return Error.Validation($"The name must not be longer than {NameMaximumLength} characters");
        }

        return new MeterSeries
        {
            Space = space,
            SpaceId = space.Id,
            Resource = resource,
            ResourceId = resource.Id,
            Residence = residence,
            ResidenceId = residence?.Id,
            Name = trimmed,
            IsDefault = isDefault
        };
    }

    /// <summary>Closes the series, which archives it. Its entries stay.</summary>
    /// <param name="utcNow">The current time (UTC).</param>
    /// <returns>A successful result, or a conflict when it is already closed.</returns>
    public Result<bool> Close(DateTime utcNow)
    {
        if (ClosedAt is not null)
        {
            return Error.Conflict("The meter series is already closed");
        }

        ClosedAt = utcNow;
        return true;
    }

    /// <summary>Takes a closed series back into use.</summary>
    /// <returns>A successful result, or a conflict when it is not closed or its residence is.</returns>
    public Result<bool> Reopen()
    {
        if (ClosedAt is null)
        {
            return Error.Conflict("The meter series is not closed");
        }

        if (Residence is { IsClosed: true })
        {
            return Error.Conflict("The residence is closed. Reopen it first");
        }

        ClosedAt = null;
        return true;
    }

    /// <summary>
    /// Checks whether an entry may be written. An archived series only takes explicit corrections and late entries.
    /// The day must always fit the period of the residence; otherwise the period has to be corrected first.
    /// </summary>
    /// <param name="day">The day of the entry.</param>
    /// <param name="isCorrection">Whether the user explicitly corrects or completes the past.</param>
    /// <returns>A successful result, or the reason why the entry is not allowed.</returns>
    public Result<bool> CheckEntry(DateOnly day, bool isCorrection)
    {
        if (IsArchived && !isCorrection)
        {
            return Error.Conflict("The meter series is closed and takes no new entries");
        }

        if (Residence is not null && !Residence.Contains(day))
        {
            return Error.Validation($"{day:yyyy-MM-dd} is outside the period of the residence");
        }

        return true;
    }

    /// <summary>Changes the residence. Only <see cref="Services.MeterSeriesAssignment" /> may do this, after a preview.</summary>
    internal void AssignTo(Residence residence)
    {
        Residence = residence;
        ResidenceId = residence.Id;
    }

    // Entities that are not saved yet have no id, so the reference decides for them.
    internal static bool IsSame(Space space, Space? other, Guid? otherId) =>
        ReferenceEquals(space, other) || otherId is { } id && id != Guid.Empty && id == space.Id;
}
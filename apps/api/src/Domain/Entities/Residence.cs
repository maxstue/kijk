using Kijk.Shared;

namespace Kijk.Domain.Entities;

/// <summary>
/// A place the members of a space live or lived in. Its period consists of calendar days without a time zone: the
/// first and the last day both belong to it, so moving out of one residence and into the next can happen on the same
/// day. Residences may overlap. An unknown first or last day stays <see langword="null" /> and does not limit entries.
/// Closing a residence archives it with its meter series; it never deletes data.
/// </summary>
public sealed class Residence : BaseEntity
{
    /// <summary>The maximum length of a name.</summary>
    public const int NameMaximumLength = 100;

    private Residence()
    {
    }

    /// <summary>Gets the display name.</summary>
    public string Name { get; private set; } = null!;

    /// <summary>Gets the first day (inclusive), or <see langword="null" /> when it is unknown.</summary>
    public DateOnly? StartDate { get; private set; }

    /// <summary>Gets the last day (inclusive), or <see langword="null" /> when it is open or unknown.</summary>
    public DateOnly? EndDate { get; private set; }

    /// <summary>Gets when the residence was closed (UTC), or <see langword="null" /> while it is in use.</summary>
    public DateTime? ClosedAt { get; private set; }

    /// <summary>Gets the id of <see cref="Space" />.</summary>
    public Guid SpaceId { get; private set; }

    /// <summary>Gets the owning space.</summary>
    public Space Space { get; private set; } = null!;

    /// <summary>Gets whether the residence is closed and therefore archived.</summary>
    public bool IsClosed => ClosedAt is not null;

    /// <summary>Creates a residence in use.</summary>
    /// <param name="space">The owning space.</param>
    /// <param name="name">The display name; an address is not required.</param>
    /// <param name="startDate">The first day, if known.</param>
    /// <param name="endDate">The last day, if already known.</param>
    /// <returns>The residence, or a validation error.</returns>
    public static Result<Residence> Create(Space space, string name, DateOnly? startDate, DateOnly? endDate = null)
    {
        var trimmed = name.Trim();
        if (trimmed.Length is 0 or > NameMaximumLength)
        {
            return Error.Validation($"The name must be between 1 and {NameMaximumLength} characters long");
        }

        return ValidatePeriod(startDate, endDate) is { } error
            ? error
            : new Residence { Space = space, SpaceId = space.Id, Name = trimmed, StartDate = startDate, EndDate = endDate };
    }

    /// <summary>Deliberately corrects the period, also after closing. Entries and their values stay as they are.</summary>
    /// <param name="startDate">The first day, or <see langword="null" /> when it is unknown.</param>
    /// <param name="endDate">The last day, or <see langword="null" /> when it is open or unknown.</param>
    /// <returns>A successful result, or a validation error.</returns>
    public Result<bool> ChangePeriod(DateOnly? startDate, DateOnly? endDate)
    {
        if (ValidatePeriod(startDate, endDate) is { } error)
        {
            return error;
        }

        StartDate = startDate;
        EndDate = endDate;
        return true;
    }

    /// <summary>Closes the residence, which archives all of its meter series.</summary>
    /// <param name="lastDay">The last day, or <see langword="null" /> to keep the known last day.</param>
    /// <param name="utcNow">The current time (UTC).</param>
    /// <returns>A successful result, or an error when it is already closed or the period would be invalid.</returns>
    public Result<bool> Close(DateOnly? lastDay, DateTime utcNow)
    {
        if (IsClosed)
        {
            return Error.Conflict("The residence is already closed");
        }

        var change = ChangePeriod(StartDate, lastDay ?? EndDate);
        if (change.IsSuccess)
        {
            ClosedAt = utcNow;
        }

        return change;
    }

    /// <summary>
    /// Takes the residence back into use and opens its period again. Meter series that were closed on their own stay
    /// closed.
    /// </summary>
    /// <returns>A successful result, or a conflict when the residence is not closed.</returns>
    public Result<bool> Reopen()
    {
        if (!IsClosed)
        {
            return Error.Conflict("The residence is not closed");
        }

        ClosedAt = null;
        EndDate = null;
        return true;
    }

    /// <summary>Returns whether a day belongs to the period. Unknown boundaries do not exclude any day.</summary>
    /// <param name="day">The calendar day.</param>
    /// <returns>Whether the day is within the first and last day, both included.</returns>
    public bool Contains(DateOnly day) => (StartDate is null || day >= StartDate) && (EndDate is null || day <= EndDate);

    private static Error? ValidatePeriod(DateOnly? startDate, DateOnly? endDate) =>
        endDate < startDate ? Error.Validation("The last day must not be before the first day") : null;
}
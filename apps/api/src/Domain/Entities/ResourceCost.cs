using Kijk.Shared;

namespace Kijk.Domain.Entities;

/// <summary>
/// What a space paid for a resource in one or more whole months, as stated on the bill. The periods of a resource never
/// overlap, so no month is counted twice.
/// </summary>
public sealed class ResourceCost : BaseEntity
{
    /// <summary>The maximum length of a note.</summary>
    public const int NoteMaximumLength = 250;

    private ResourceCost()
    {
    }

    /// <summary>Gets the paid amount in EUR.</summary>
    public decimal Amount { get; private set; }

    /// <summary>Gets the first day (UTC) of the first month.</summary>
    public DateTime Start { get; private set; }

    /// <summary>Gets the first day (UTC) after the last month.</summary>
    public DateTime End { get; private set; }

    /// <summary>Gets an optional note.</summary>
    public string? Note { get; private set; }

    /// <summary>Gets the id of <see cref="Resource" />.</summary>
    public Guid ResourceId { get; private set; }

    /// <summary>Gets the paid resource: a resource of the space or a global system resource.</summary>
    public Resource Resource { get; private set; } = null!;

    /// <summary>Gets the id of <see cref="Space" />.</summary>
    public Guid SpaceId { get; private set; }

    /// <summary>Gets the owning space.</summary>
    public Space Space { get; private set; } = null!;

    /// <summary>Creates a cost.</summary>
    /// <param name="space">The owning space.</param>
    /// <param name="resource">A resource that is available in the space.</param>
    /// <param name="firstMonth">A day in the first month.</param>
    /// <param name="lastMonth">A day in the last month.</param>
    /// <param name="amount">The paid amount in EUR.</param>
    /// <param name="note">An optional note.</param>
    /// <returns>The new cost.</returns>
    public static ResourceCost Create(Space space, Resource resource, DateOnly firstMonth, DateOnly lastMonth, decimal amount, string? note = null)
    {
        var cost = new ResourceCost { Space = space, SpaceId = space.Id, Resource = resource, ResourceId = resource.Id };
        cost.Update(firstMonth, lastMonth, amount, note);
        return cost;
    }

    /// <summary>Changes the cost; a blank note becomes <see langword="null" />.</summary>
    /// <param name="firstMonth">A day in the first month.</param>
    /// <param name="lastMonth">A day in the last month.</param>
    /// <param name="amount">The paid amount in EUR.</param>
    /// <param name="note">An optional note.</param>
    public void Update(DateOnly firstMonth, DateOnly lastMonth, decimal amount, string? note)
    {
        Start = ToMonthStart(firstMonth);
        End = ToMonthStart(lastMonth).AddMonths(1);
        Amount = amount;
        Note = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
    }

    private static DateTime ToMonthStart(DateOnly date) => new(date.Year, date.Month, 1, 0, 0, 0, DateTimeKind.Utc);
}
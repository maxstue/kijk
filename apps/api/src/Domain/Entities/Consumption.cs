using Kijk.Domain.ValueObjects;
using Kijk.Shared;

namespace Kijk.Domain.Entities;

/// <summary>
/// Describes how a consumption value was entered.
/// </summary>
public enum ConsumptionValueType
{
    /// <summary>
    /// A cumulative meter reading.
    /// </summary>
    Absolute,

    /// <summary>
    /// Consumption since the previous reading.
    /// </summary>
    Relative
}

/// <summary>
/// Represents a consumption of a resource.
/// </summary>
public sealed class Consumption : BaseEntity
{
    /// <summary>Gets or sets the display name of the entry.</summary>
    public required string Name { get; set; }
    /// <summary>Gets or sets an optional description.</summary>
    public string? Description { get; set; }

    /// <summary>
    /// The value of the consumption.
    /// </summary>
    public required decimal Value { get; set; }

    /// <summary>
    /// Describes whether <see cref="Value"/> is a meter reading or a relative consumption value.
    /// </summary>
    public ConsumptionValueType ValueType { get; set; } = ConsumptionValueType.Relative;

    /// <summary>
    /// Indicates that this absolute reading starts a new meter calculation segment.
    /// </summary>
    public bool StartsNewMeterSegment { get; set; }

    /// <summary>
    /// The normalized consumption represented by this entry.
    /// </summary>
    public decimal CalculatedConsumption { get; set; }

    /// <summary>Gets or sets the id of <see cref="Resource" />.</summary>
    public Guid ResourceId { get; set; }
    /// <summary>
    /// The resource that was used.
    /// </summary>
    public required Resource Resource { get; set; }

    /// <summary>
    /// The UTC calendar day of the consumption.
    /// </summary>
    public required DateTime Date { get; set; }

    /// <summary>Gets or sets the id of <see cref="Space" />.</summary>
    public Guid SpaceId { get; set; }
    /// <summary>
    /// The space that the consumption is for.
    /// </summary>
    public required Space Space { get; set; }

    /// <summary>Gets or sets the id of <see cref="Residence" />.</summary>
    public Guid? ResidenceId { get; set; }
    /// <summary>
    /// The residence that the consumption belongs to, or <see langword="null" /> when none is assigned.
    /// </summary>
    public Residence? Residence { get; private set; }

    /// <summary>Creates a consumption; the date is normalized to the UTC calendar day.</summary>
    /// <param name="name">The display name.</param>
    /// <param name="type">The consumed resource.</param>
    /// <param name="space">The owning space.</param>
    /// <param name="date">The consumption date.</param>
    /// <param name="reading">The entered value and how it is interpreted.</param>
    /// <param name="description">An optional description.</param>
    /// <returns>The new consumption.</returns>
    public static Consumption Create(
        string name,
        Resource type,
        Space space,
        DateTime date,
        ConsumptionReading reading,
        string? description = null) =>
        new()
        {
            Name = name,
            Description = description,
            Resource = type,
            Value = reading.Value,
            ValueType = reading.ValueType,
            StartsNewMeterSegment = reading.StartsNewMeterSegment,
            CalculatedConsumption = reading.CalculatedConsumption,
            Date = new DateTime(date.Year, date.Month, date.Day, 0, 0, 0, DateTimeKind.Utc),
            Space = space,
            SpaceId = space.Id
        };

    /// <summary>Assigns the consumption to a residence of the same space whose period includes its day.</summary>
    /// <param name="residence">The residence.</param>
    /// <returns>A successful result, or a validation error.</returns>
    public Result<bool> AssignTo(Residence residence)
    {
        if (residence.SpaceId != SpaceId)
        {
            return Error.Validation("The residence belongs to another space");
        }

        if (!residence.Contains(DateOnly.FromDateTime(Date)))
        {
            return Error.Validation("The date is outside the period of the residence");
        }

        Residence = residence;
        return true;
    }
}
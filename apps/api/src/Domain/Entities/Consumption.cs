using Kijk.Domain.ValueObjects;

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
    /// <summary>Gets the optional description; it is changed through <see cref="Describe" />.</summary>
    public string? Description { get; private set; }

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

    /// <summary>Gets or sets the id of <see cref="Meter" />.</summary>
    public Guid MeterId { get; set; }
    /// <summary>
    /// The meter that the entry belongs to. It has the same space and resource as the entry.
    /// </summary>
    public required Meter Meter { get; set; }

    /// <summary>Creates a consumption; the date is normalized to the UTC calendar day.</summary>
    /// <param name="name">The display name.</param>
    /// <param name="meter">The meter, which determines the space and the resource.</param>
    /// <param name="date">The consumption date.</param>
    /// <param name="reading">The entered value and how it is interpreted.</param>
    /// <param name="description">An optional description.</param>
    /// <returns>The new consumption.</returns>
    public static Consumption Create(
        string name,
        Meter meter,
        DateTime date,
        ConsumptionReading reading,
        string? description = null)
    {
        var consumption = new Consumption
        {
            Name = name,
            Resource = meter.Resource,
            ResourceId = meter.ResourceId,
            Meter = meter,
            MeterId = meter.Id,
            Value = reading.Value,
            ValueType = reading.ValueType,
            StartsNewMeterSegment = reading.StartsNewMeterSegment,
            CalculatedConsumption = reading.CalculatedConsumption,
            Date = new DateTime(date.Year, date.Month, date.Day, 0, 0, 0, DateTimeKind.Utc),
            Space = meter.Space,
            SpaceId = meter.SpaceId
        };
        consumption.Describe(description);
        return consumption;
    }

    /// <summary>Changes the description; a blank one becomes <see langword="null" />.</summary>
    /// <param name="description">The new description.</param>
    public void Describe(string? description) =>
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();

    /// <summary>Moves the entry to another meter of the same space and takes over its resource.</summary>
    /// <param name="meter">The new meter.</param>
    public void MoveTo(Meter meter)
    {
        Meter = meter;
        MeterId = meter.Id;
        Resource = meter.Resource;
        ResourceId = meter.ResourceId;
    }
}
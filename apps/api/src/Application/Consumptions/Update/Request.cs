namespace Kijk.Application.Consumptions.Update;

/// <summary>Changes to a consumption; <see langword="null" /> values keep the current value.</summary>
/// <param name="Name">The new display name.</param>
/// <param name="Value">The new value.</param>
/// <param name="ValueType">Whether the value is a meter reading or the consumed amount.</param>
/// <param name="ResourceId">The new resource.</param>
/// <param name="Date">The new date.</param>
/// <param name="StartsNewMeterSegment">Whether a meter reading starts a new segment.</param>
/// <param name="MeterId">The new meter. Without it, a new resource uses its only active meter.</param>
/// <param name="Description">The new description; an empty text removes it.</param>
public record UpdateConsumptionRequest(
    string? Name,
    decimal? Value,
    UpdateConsumptionValueTypes? ValueType,
    Guid? ResourceId,
    DateTime? Date,
    bool? StartsNewMeterSegment = null,
    Guid? MeterId = null,
    string? Description = null);

/// <summary>How the entered value of a consumption is interpreted.</summary>
public enum UpdateConsumptionValueTypes
{
    /// <summary>A meter reading; the consumption is the difference to the previous reading.</summary>
    Absolute,

    /// <summary>The consumed amount itself.</summary>
    Relative
}
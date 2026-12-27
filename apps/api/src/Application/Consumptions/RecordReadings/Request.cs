namespace Kijk.Application.Consumptions.RecordReadings;

/// <summary>The readings or consumed amounts of several meters on one day.</summary>
/// <param name="Date">The day all meters were read.</param>
/// <param name="Readings">One reading per meter.</param>
public record RecordReadingsRequest(DateTime Date, IReadOnlyList<MeterReadingRequest> Readings);

/// <summary>The reading or consumed amount of one meter.</summary>
/// <param name="ResourceId">The measured resource.</param>
/// <param name="Value">The current reading, after a replacement the one of the new meter; or the consumed amount.</param>
/// <param name="MeterId">The meter; optional while the resource has at most one active meter.</param>
/// <param name="Replacement">The readings at the replacement if the meter was replaced since its last reading.</param>
/// <param name="ValueType">Whether <paramref name="Value" /> is a meter reading or the consumed amount.</param>
/// <param name="Description">An optional description, e.g. what explains an unusual consumption.</param>
public record MeterReadingRequest(
    Guid ResourceId,
    decimal Value,
    Guid? MeterId = null,
    MeterReplacementRequest? Replacement = null,
    MeterReadingValueTypes ValueType = MeterReadingValueTypes.Absolute,
    string? Description = null);

/// <summary>How the entered value of a meter is interpreted.</summary>
public enum MeterReadingValueTypes
{
    /// <summary>A meter reading; the consumption is the difference to the previous reading.</summary>
    Absolute,

    /// <summary>The consumed amount itself.</summary>
    Relative
}

/// <summary>The readings at the replacement of a meter.</summary>
/// <param name="FinalReading">The last reading of the old meter.</param>
/// <param name="InitialReading">The first reading of the new meter.</param>
public record MeterReplacementRequest(decimal FinalReading, decimal InitialReading);
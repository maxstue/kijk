namespace Kijk.Application.Consumptions.RecordReadings;

/// <summary>The readings of several meters on one day.</summary>
/// <param name="Date">The day all meters were read.</param>
/// <param name="Readings">One reading per meter.</param>
public record RecordReadingsRequest(DateTime Date, IReadOnlyList<MeterReadingRequest> Readings);

/// <summary>The reading of one meter.</summary>
/// <param name="ResourceId">The measured resource.</param>
/// <param name="Value">The current reading; after a replacement the one of the new meter.</param>
/// <param name="MeterId">The meter; optional while the resource has at most one active meter.</param>
/// <param name="Replacement">The readings at the replacement if the meter was replaced since its last reading.</param>
public record MeterReadingRequest(
    Guid ResourceId,
    decimal Value,
    Guid? MeterId = null,
    MeterReplacementRequest? Replacement = null);

/// <summary>The readings at the replacement of a meter.</summary>
/// <param name="FinalReading">The last reading of the old meter.</param>
/// <param name="InitialReading">The first reading of the new meter.</param>
public record MeterReplacementRequest(decimal FinalReading, decimal InitialReading);
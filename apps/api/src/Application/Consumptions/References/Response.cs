using Kijk.Domain.Entities;
using Kijk.Domain.Services;

namespace Kijk.Application.Consumptions.References;

/// <summary>What a new or edited entry of a meter is compared with.</summary>
/// <param name="MeterId">The meter id.</param>
/// <param name="LatestValueType">How the value of the latest entry of the meter is interpreted.</param>
/// <param name="PreviousReading">The reading before the entry, or <see langword="null" /> when the entry is the starting point.</param>
/// <param name="ExpectedMaximum">The highest consumption to expect, or <see langword="null" /> when there are too few entries to compare with.</param>
public sealed record ConsumptionReferenceResponse(
    Guid MeterId,
    ConsumptionValueType LatestValueType,
    PreviousReading? PreviousReading,
    ExpectedMaximum? ExpectedMaximum);
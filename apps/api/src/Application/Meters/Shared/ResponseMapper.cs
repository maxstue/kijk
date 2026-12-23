using Kijk.Domain.Entities;
using Riok.Mapperly.Abstractions;

namespace Kijk.Application.Meters.Shared;

/// <summary>
/// Maps meter entities to API responses.
/// </summary>
[Mapper]
public static partial class MeterResponseMapper
{
    /// <summary>Maps a materialized meter to a response.</summary>
    /// <param name="source">The meter to map.</param>
    /// <returns>The mapped response.</returns>
    public static partial MeterResponse ToResponse(this Meter source);

    /// <summary>Projects meters to responses in the underlying query provider.</summary>
    /// <param name="source">The meter query.</param>
    /// <returns>The projected response query.</returns>
    public static partial IQueryable<MeterResponse> ToResponse(this IQueryable<Meter> source);
}
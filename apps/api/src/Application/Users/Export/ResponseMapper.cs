using Kijk.Domain.Entities;
using Riok.Mapperly.Abstractions;

namespace Kijk.Application.Users.Export;

/// <summary>Maps data exports to API responses.</summary>
[Mapper]
public static partial class DataExportResponseMapper
{
    /// <summary>Maps a materialized export to a response.</summary>
    /// <param name="source">The export.</param>
    /// <returns>The mapped response.</returns>
    public static partial DataExportResponse ToResponse(this DataExport source);

    /// <summary>Projects exports to responses in the database, without loading their archives.</summary>
    /// <param name="source">The export query.</param>
    /// <returns>The projected response query.</returns>
    public static partial IQueryable<DataExportResponse> ToResponse(this IQueryable<DataExport> source);
}
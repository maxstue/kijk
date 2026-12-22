using Kijk.Shared;

namespace Kijk.Application.Users.Export;

/// <summary>The state of a data export.</summary>
/// <param name="Id">The export id.</param>
/// <param name="Status">The state of the export.</param>
/// <param name="CreatedAt">When the export was requested (UTC).</param>
/// <param name="ExpiresAt">Until when a finished export can be downloaded (UTC).</param>
public sealed record DataExportResponse(Guid Id, DataExportStatus Status, DateTime CreatedAt, DateTime ExpiresAt);

/// <summary>The current user's latest data export.</summary>
/// <param name="Export">The export, or <see langword="null" /> when none was requested or the last one expired.</param>
public sealed record LatestDataExportResponse(DataExportResponse? Export);
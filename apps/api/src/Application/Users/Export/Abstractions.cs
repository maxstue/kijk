namespace Kijk.Application.Users.Export;

/// <summary>Creates the archive of a requested export in the background.</summary>
/// <param name="ExportId">The export.</param>
public sealed record ExportUserData(Guid ExportId);
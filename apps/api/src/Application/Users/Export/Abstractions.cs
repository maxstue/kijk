namespace Kijk.Application.Users.Export;

/// <summary>Creates the archive of a requested export in the background.</summary>
/// <param name="ExportId">The export.</param>
public sealed record ExportUserData(Guid ExportId);

/// <summary>
/// Encrypts data exports before they are stored. The key is kept apart from the database.
/// </summary>
public interface IDataExportProtector
{
    /// <summary>Encrypts an archive.</summary>
    /// <param name="content">The plain archive.</param>
    /// <returns>The encrypted archive.</returns>
    byte[] Protect(byte[] content);

    /// <summary>Decrypts an archive.</summary>
    /// <param name="content">The encrypted archive.</param>
    /// <returns>The plain archive.</returns>
    byte[] Unprotect(byte[] content);
}
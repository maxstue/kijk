namespace Kijk.Application.Shared.Security;

/// <summary>
/// Encrypts files before they are stored. The key is kept apart from the database.
/// </summary>
public interface IFileProtector
{
    /// <summary>Encrypts a file.</summary>
    /// <param name="purpose">What the file is; content can only be decrypted with the purpose it was encrypted for, so a purpose must never change.</param>
    /// <param name="content">The plain content.</param>
    /// <returns>The encrypted content.</returns>
    byte[] Protect(string purpose, byte[] content);

    /// <summary>Decrypts a file.</summary>
    /// <param name="purpose">The purpose the file was encrypted for.</param>
    /// <param name="content">The encrypted content.</param>
    /// <returns>The plain content.</returns>
    byte[] Unprotect(string purpose, byte[] content);
}
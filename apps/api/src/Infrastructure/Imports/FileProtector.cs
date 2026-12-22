using Kijk.Application.Shared.Security;
using Microsoft.AspNetCore.DataProtection;

namespace Kijk.Infrastructure.Imports;

/// <summary>
/// Encrypts stored files with ASP.NET Data Protection. Its key ring lives in Postgres, encrypted with a key from
/// Infisical.
/// </summary>
/// <param name="provider">The data protection provider.</param>
internal sealed class FileProtector(IDataProtectionProvider provider) : IFileProtector
{
    /// <inheritdoc />
    public byte[] Protect(string purpose, byte[] content) => provider.CreateProtector(purpose).Protect(content);

    /// <inheritdoc />
    public byte[] Unprotect(string purpose, byte[] content) => provider.CreateProtector(purpose).Unprotect(content);
}
using Kijk.Application.Users.Export;
using Microsoft.AspNetCore.DataProtection;

namespace Kijk.Infrastructure.Users.Export;

/// <summary>
/// Encrypts data exports with ASP.NET Data Protection. Its own purpose keeps them apart from uploaded import files.
/// </summary>
/// <param name="provider">The data protection provider.</param>
internal sealed class DataExportProtector(IDataProtectionProvider provider) : IDataExportProtector
{
    private readonly IDataProtector _protector = provider.CreateProtector("Kijk.Users.DataExport.v1");

    /// <inheritdoc />
    public byte[] Protect(byte[] content) => _protector.Protect(content);

    /// <inheritdoc />
    public byte[] Unprotect(byte[] content) => _protector.Unprotect(content);
}
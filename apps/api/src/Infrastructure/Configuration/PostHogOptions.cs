namespace Kijk.Infrastructure.Configuration;

/// <summary>Server-only PostHog credentials, separate from the public ingestion token.</summary>
internal sealed class PostHogOptions
{
    /// <summary>Project secret with feature_flag:read and transactional_email:write permissions.</summary>
    public string? SecretApiKey { get; set; }
}
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Users.Shared;

/// <summary>The current user's account settings.</summary>
/// <param name="Id">The user id.</param>
/// <param name="AuthId">The authentication provider's user id.</param>
/// <param name="Name">The Kijk user name.</param>
/// <param name="Tag">The four-digit number that makes the name unique.</param>
/// <param name="Email">The email address.</param>
/// <param name="UseDefaultResources">Whether the system default resources are enabled.</param>
/// <param name="AnalyticsConsent">The analytics preference.</param>
/// <param name="AnalyticsConsentUpdatedAt">When the analytics preference last changed.</param>
/// <param name="OnboardingCompletedAt">When onboarding was completed.</param>
/// <param name="InvitationEmailsEnabled">Whether to email the user about new inbox invitations.</param>
/// <param name="AiEnabled">Whether AI features are allowed for the user.</param>
/// <param name="SensitiveDataConsentAt">When the user consented to processing sensitive bank data.</param>
public record UserResponse(
    Guid Id,
    string? AuthId,
    string? Name,
    int Tag,
    string? Email,
    bool? UseDefaultResources,
    AnalyticsConsent? AnalyticsConsent,
    DateTime? AnalyticsConsentUpdatedAt,
    DateTime? OnboardingCompletedAt,
    bool InvitationEmailsEnabled,
    bool AiEnabled,
    DateTime? SensitiveDataConsentAt)
{
    /// <summary>
    /// Gets whether the user has completed onboarding.
    /// </summary>
    public bool OnboardingCompleted => OnboardingCompletedAt.HasValue;

    /// <summary>
    /// Gets the unique name, for example <c>Max#4821</c>, with which others invite the user into a space. It is an
    /// identifier and never part of telemetry or logs.
    /// </summary>
    public string? UniqueName => Name is null ? null : User.FormatUniqueName(Name, Tag);
}
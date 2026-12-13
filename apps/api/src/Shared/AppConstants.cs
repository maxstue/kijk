namespace Kijk.Shared;

/// <summary>Application-wide constant names.</summary>
public static class AppConstants
{
    /// <summary>
    /// Defines authorization policies used by the app.
    /// </summary>
    public static class Policies
    {
        /// <summary>Requires an authenticated identity.</summary>
        public const string Authenticated = "Authenticated";

        /// <summary>Requires a user who completed onboarding.</summary>
        public const string OnboardingCompleted = "OnboardingCompleted";

        private const string SpacePermissionPrefix = "SpacePermission:";

        /// <summary>
        /// Gets the name of the policy that requires a permission in the user's active space.
        /// </summary>
        /// <param name="permission">The permission name.</param>
        /// <returns>The policy name.</returns>
        public static string SpacePermission(string permission) => SpacePermissionPrefix + permission;

        /// <summary>
        /// Determines whether a policy name requires a space permission.
        /// </summary>
        /// <param name="policy">The policy name.</param>
        /// <returns><see langword="true"/> for space-permission policies.</returns>
        public static bool IsSpacePermission(string? policy) =>
            policy?.StartsWith(SpacePermissionPrefix, StringComparison.Ordinal) is true;
    }

    /// <summary>
    /// The keys of the PostHog feature flags that switch optional parts of Kijk on or off. Create a boolean flag with the
    /// same key in PostHog; a flag that exists but is off for a user hides the part from them.
    /// </summary>
    public static class Features
    {
        /// <summary>The whole finance area: accounts, transactions, budgets, categories and imports.</summary>
        public const string Finances = "finances";

        /// <summary>The AI assistance of the bank import, in addition to the server-side AI kill switch.</summary>
        public const string AiImport = "ai-import";
    }

    /// <summary>The request log property with the endpoint's route template; unlike the path it holds no ids.</summary>
    public const string RequestRoute = "RequestRoute";

    /// <summary>The response header carrying the request's trace id.</summary>
    public const string TraceId = "X-Trace-Id";

    /// <summary>The name of the per-user rate limit policy.</summary>
    public const string RateLimit = "PerUserRatelimit";

    /// <summary>The name of the per-user rate limit for file uploads.</summary>
    public const string UploadRateLimit = "PerUserUploadRatelimit";

    /// <summary>The name of the per-user rate limit for new invitations.</summary>
    public const string InvitationRateLimit = "PerUserInvitationRatelimit";

    /// <summary>Default colors.</summary>
    public static class Colors
    {
        /// <summary>The default color for new resources.</summary>
        public const string Default = "#89CEA4";
    }
}
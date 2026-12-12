using Kijk.Application.Shared.Identity;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Spaces.Shared;

namespace Kijk.Application.Notifications;

/// <summary>Rechecks eligibility at delivery time, including on retries and manual replay.</summary>
public sealed class InboxNotificationHandler(
    IAppDbContext db, IIdentityProvider identity, INotificationProtector protector, IEmailSender sender, TimeProvider clock)
{
    /// <summary>Sends a generic alert to the account's current verified address.</summary>
    public async Task HandleAsync(InboxNotification message, CancellationToken cancellationToken)
    {
        if (!sender.Enabled)
        {
            return;
        }

        var id = protector.Unprotect(message);
        var pending = db.SpaceInvitations.Pending(clock.GetUtcNow().UtcDateTime);
        var authId = await db.Users
            .Where(user => user.InvitationEmailsEnabled && user.DeletionRequestedAt == null && user.OnboardingCompletedAt != null
                && pending.Any(item => item.Id == id && item.InviteeAuthId == user.AuthId))
            .Select(user => user.AuthId)
            .SingleOrDefaultAsync(cancellationToken);
        if (authId is null)
        {
            return;
        }

        ExternalIdentity account;
        try
        {
            account = await identity.GetAsync(authId, cancellationToken);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            // Provider exceptions may include account data. Never persist them in Wolverine.
            throw new HttpRequestException("Inbox notification identity lookup failed.");
        }

        if (account.Email is { Length: > 0 } address && account.VerifiedEmails.Contains(address, StringComparer.OrdinalIgnoreCase))
        {
            await sender.SendInboxInvitationAsync(id, address, cancellationToken);
        }
    }
}
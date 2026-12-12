using Kijk.Application.Shared.Jobs;
using Kijk.Application.Shared.Persistence;

namespace Kijk.Application.Notifications;

/// <summary>Commits the invitation and any requested notification together.</summary>
public sealed class InboxNotifications(IAppDbContext db, IJobQueue jobs, INotificationProtector protector, IEmailSender sender)
{
    /// <summary>Also commits an explicit transaction when linking a reserved email invitation.</summary>
    public async Task SaveAsync(Guid invitationId, string authId, CancellationToken cancellationToken)
    {
        if (sender.Enabled && await db.Users.AnyAsync(user => user.AuthId == authId && user.InvitationEmailsEnabled
            && user.OnboardingCompletedAt != null && user.DeletionRequestedAt == null, cancellationToken))
        {
            await jobs.SaveChangesAndEnqueueAsync(protector.Protect(invitationId), cancellationToken);
            return;
        }

        await db.SaveChangesAsync(cancellationToken);
        if (db.Database.CurrentTransaction is { } transaction)
        {
            await transaction.CommitAsync(cancellationToken);
        }
    }
}
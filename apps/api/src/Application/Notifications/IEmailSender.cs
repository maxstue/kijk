namespace Kijk.Application.Notifications;

/// <summary>Delivers transactional email without exposing provider response bodies to the queue.</summary>
public interface IEmailSender
{
    /// <summary>Whether this deployment can send mail.</summary>
    bool Enabled { get; }

    /// <summary>Submits an inbox invitation with the provider template and the same key across delivery attempts.</summary>
    Task SendInboxInvitationAsync(Guid key, string recipient, CancellationToken cancellationToken);
}

/// <summary>Only the encrypted invitation reference crosses the outbox boundary.</summary>
public sealed record InboxNotification(string ProtectedId);

/// <summary>Protects the reference with the shared application key ring.</summary>
public interface INotificationProtector
{
    /// <summary>Creates a durable message.</summary>
    InboxNotification Protect(Guid invitationId);

    /// <summary>Authenticates and recovers the invitation reference.</summary>
    Guid Unprotect(InboxNotification message);
}
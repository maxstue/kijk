using Kijk.Application.Notifications;

namespace Kijk.Infrastructure.Notifications;

/// <summary>Dispatches durable inbox alerts after the invitation commits.</summary>
public static class InboxNotificationMessageHandler
{
    /// <summary>Runs the delivery use case in the message scope.</summary>
    public static Task Handle(InboxNotification message, InboxNotificationHandler handler, CancellationToken cancellationToken) =>
        handler.HandleAsync(message, cancellationToken);
}
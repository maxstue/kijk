using Kijk.Application.Notifications;
using Microsoft.AspNetCore.DataProtection;

namespace Kijk.Infrastructure.Notifications;

internal sealed class NotificationProtector(IDataProtectionProvider provider) : INotificationProtector
{
    private readonly IDataProtector _protector = provider.CreateProtector("Kijk.Notifications.Inbox.v1");

    public InboxNotification Protect(Guid invitationId) => new(_protector.Protect(invitationId.ToString("N")));

    public Guid Unprotect(InboxNotification message) => Guid.ParseExact(_protector.Unprotect(message.ProtectedId), "N");
}
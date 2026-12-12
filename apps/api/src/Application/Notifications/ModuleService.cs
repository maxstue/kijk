using Microsoft.Extensions.DependencyInjection;

namespace Kijk.Application.Notifications;

/// <summary>Registers transactional notifications.</summary>
public sealed class ModuleService : IModule
{
    /// <inheritdoc />
    public IServiceCollection RegisterServices(IServiceCollection services) =>
        services.AddScoped<InboxNotificationHandler>().AddScoped<InboxNotifications>();
}
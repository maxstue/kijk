using System.Diagnostics;
using Kijk.Application.Notifications;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Kijk.Infrastructure.Notifications;

internal static class NotificationsDependencyInjection
{
    internal static IServiceCollection AddNotifications(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton<INotificationProtector, NotificationProtector>();
        services.Configure<EmailOptions>(configuration.GetSection("Email"));
        services.AddHttpClient<PostHogEmailSender>(client => client.Timeout = TimeSpan.FromSeconds(10))
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
            {
                AllowAutoRedirect = false,
                ActivityHeadersPropagator = DistributedContextPropagator.CreateNoOutputPropagator()
            })
            .ConfigureAdditionalHttpMessageHandlers((handlers, _) => handlers.Clear());
        services.AddScoped<IEmailSender>(provider =>
        {
            var environment = provider.GetRequiredService<IHostEnvironment>();
            return environment.IsDevelopment() || environment.IsEnvironment(Jobs.JobsDependencyInjection.TestingEnvironment)
                ? new LocalEmailSender(configuration.GetValue<bool>("Email:Simulate"))
                : provider.GetRequiredService<PostHogEmailSender>();
        });
        services.AddHostedService<EmailStartup>();
        return services;
    }

    private sealed class LocalEmailSender(bool enabled) : IEmailSender
    {
        public bool Enabled => enabled;

        public Task SendInboxInvitationAsync(Guid key, string recipient, CancellationToken cancellationToken) =>
            Task.CompletedTask;
    }

    private sealed class EmailStartup(IServiceScopeFactory scopes, ILogger<EmailStartup> logger) : IHostedService
    {
        public Task StartAsync(CancellationToken cancellationToken)
        {
            using var scope = scopes.CreateScope();
            if (!scope.ServiceProvider.GetRequiredService<IEmailSender>().Enabled)
            {
                logger.LogInformation("Inbox email delivery is disabled.");
            }

            return Task.CompletedTask;
        }

        public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
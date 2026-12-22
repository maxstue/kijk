using Kijk.Application.Users.AcceptInvitation;
using Kijk.Application.Users.CompleteOnboarding;
using Kijk.Application.Users.DeclineInvitation;
using Kijk.Application.Users.Delete;
using Kijk.Application.Users.Export;
using Kijk.Application.Users.Features;
using Kijk.Application.Users.Invitations;
using Kijk.Application.Users.Me;
using Kijk.Application.Users.RequestDeletion;
using Kijk.Application.Users.SetDefaultSpace;
using Kijk.Application.Users.Shared;
using Kijk.Application.Users.Update;
using Microsoft.Extensions.DependencyInjection;

namespace Kijk.Application.Users;

/// <summary>Registers the handlers and services owned by the Users feature.</summary>
public sealed class ModuleService : IModule
{
    /// <inheritdoc />
    public IServiceCollection RegisterServices(IServiceCollection services)
    {
        services.AddScoped<AcceptInvitationHandler>();
        services.AddScoped<AccountEraser>();
        services.AddScoped<DeclineInvitationHandler>();
        services.AddScoped<InvitationsHandler>();
        services.AddScoped<UniqueNameSaver>();
        services.AddScoped<RequestDeletionHandler>();
        services.AddScoped<RequestExportHandler>();
        services.AddScoped<LatestExportHandler>();
        services.AddScoped<DownloadExportHandler>();
        services.AddScoped<ExportProcessor>();
        services.AddScoped<ExportCollector>();
        services.AddScoped<CleanupExportsHandler>();
        services.AddScoped<SetDefaultSpaceHandler>();
        services.AddScoped<MeHandler>();
        services.AddScoped<FeaturesHandler>();
        services.AddScoped<UpdateHandler>();
        services.AddScoped<CompleteOnboardingHandler>();
        services.AddScoped<Kijk.Application.Users.Guide.GuideHandler>();

        return services;
    }
}
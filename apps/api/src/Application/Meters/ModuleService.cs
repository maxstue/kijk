using Kijk.Application.Meters.Counts;
using Kijk.Application.Meters.Create;
using Kijk.Application.Meters.List;
using Kijk.Application.Meters.Update;
using Microsoft.Extensions.DependencyInjection;

namespace Kijk.Application.Meters;

/// <summary>Registers the handlers and services owned by the Meters feature.</summary>
public sealed class ModuleService : IModule
{
    /// <inheritdoc />
    public IServiceCollection RegisterServices(IServiceCollection services)
    {
        services.AddScoped<CountsHandler>();
        services.AddScoped<CreateHandler>();
        services.AddScoped<ListHandler>();
        services.AddScoped<UpdateHandler>();

        return services;
    }
}
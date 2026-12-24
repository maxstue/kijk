using Kijk.Application.Costs.Create;
using Kijk.Application.Costs.Delete;
using Kijk.Application.Costs.List;
using Kijk.Application.Costs.Update;
using Microsoft.Extensions.DependencyInjection;

namespace Kijk.Application.Costs;

/// <summary>Registers the handlers and services owned by the Costs feature.</summary>
public sealed class ModuleService : IModule
{
    /// <inheritdoc />
    public IServiceCollection RegisterServices(IServiceCollection services)
    {
        services.AddScoped<CreateHandler>();
        services.AddScoped<DeleteHandler>();
        services.AddScoped<ListHandler>();
        services.AddScoped<UpdateHandler>();

        return services;
    }
}
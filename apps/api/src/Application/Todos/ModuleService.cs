using Kijk.Application.Todos.Complete;
using Kijk.Application.Todos.Create;
using Kijk.Application.Todos.Delete;
using Kijk.Application.Todos.Due;
using Kijk.Application.Todos.Plan;
using Kijk.Application.Todos.Queries;
using Kijk.Application.Todos.Reopen;
using Kijk.Application.Todos.Shared;
using Kijk.Application.Todos.Skip;
using Kijk.Application.Todos.Update;
using Microsoft.Extensions.DependencyInjection;

namespace Kijk.Application.Todos;

/// <summary>Registers the handlers and services owned by the Todos feature.</summary>
public sealed class ModuleService : IModule
{
    /// <inheritdoc />
    public IServiceCollection RegisterServices(IServiceCollection services)
    {
        services.AddScoped<CompleteHandler>();
        services.AddScoped<CreateHandler>();
        services.AddScoped<DeleteHandler>();
        services.AddScoped<DueHandler>();
        services.AddScoped<PlanHandler>();
        services.AddScoped<QueriesHandler>();
        services.AddScoped<ReopenHandler>();
        services.AddScoped<SkipHandler>();
        services.AddScoped<TodoStore>();
        services.AddScoped<UpdateHandler>();

        return services;
    }
}
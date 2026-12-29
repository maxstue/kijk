using Kijk.Api.Authorization;
using Kijk.Api.Extensions;
using Kijk.Api.Models;
using Kijk.Application.Meters.Counts;
using Kijk.Application.Meters.Create;
using Kijk.Application.Meters.List;
using Kijk.Application.Meters.Shared;
using Kijk.Application.Meters.Update;
using Kijk.Domain.Authorization;
using Kijk.Shared;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kijk.Api.Endpoints;

/// <summary>
/// Endpoints for the meters of resources.
/// </summary>
public sealed class MetersEndpoints : IEndpointGroup
{
    /// <inheritdoc />
    public IEndpointRouteBuilder MapEndpoints(IEndpointRouteBuilder builder)
    {
        var group = builder.MapSpaceGroup("meters")
            .WithTags("Meters")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted);

        group.MapGet("", List).WithName("Meters.List")
            .RequireSpacePermission(SpacePermissions.Resources.View)
            .WithSummary("Gets the meters of the active space, including archived ones");

        group.MapGet("/counts", Counts).WithName("Meters.Counts")
            .RequireSpacePermission(SpacePermissions.Resources.View)
            .WithSummary("Counts the active meters of each resource in the active space");

        group.MapPost("", Create).WithName("Meters.Create")
            .RequireSpacePermission(SpacePermissions.Resources.Configure)
            .WithRequestValidation<CreateMeterRequest>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .WithSummary("Adds a meter to a resource");

        group.MapPut("/{id:guid}", Update).WithName("Meters.Update")
            .RequireSpacePermission(SpacePermissions.Resources.Configure)
            .WithRequestValidation<UpdateMeterRequest>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .WithSummary("Renames, moves or archives a meter");

        return builder;
    }

    private static async Task<Results<Ok<List<MeterResponse>>, ProblemHttpResult>> List(ListHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(cancellationToken);
        return result.ToOk();
    }

    private static async Task<Results<Ok<List<MeterCountResponse>>, ProblemHttpResult>> Counts(CountsHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(cancellationToken);
        return result.ToOk();
    }

    private static async Task<Results<Ok<MeterResponse>, ProblemHttpResult>> Create(
        CreateMeterRequest request,
        CreateHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request, cancellationToken);
        return result.ToOk();
    }

    private static async Task<Results<Ok<MeterResponse>, ProblemHttpResult>> Update(
        Guid id,
        UpdateMeterRequest request,
        UpdateHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(id, request, cancellationToken);
        return result.ToOk();
    }
}
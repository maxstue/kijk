using Kijk.Api.Authorization;
using Kijk.Api.Extensions;
using Kijk.Api.Models;
using Kijk.Application.Costs.Create;
using Kijk.Application.Costs.Delete;
using Kijk.Application.Costs.List;
using Kijk.Application.Costs.Shared;
using Kijk.Application.Costs.Update;
using Kijk.Domain.Authorization;
using Kijk.Shared;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kijk.Api.Endpoints;

/// <summary>
/// Endpoints for the costs of resources.
/// </summary>
public sealed class CostsEndpoints : IEndpointGroup
{
    /// <inheritdoc />
    public IEndpointRouteBuilder MapEndpoints(IEndpointRouteBuilder builder)
    {
        var group = builder.MapSpaceGroup("costs")
            .WithTags("Costs")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted);

        group.MapGet("", List).WithName("Costs.List")
            .RequireSpacePermission(SpacePermissions.Consumptions.View)
            .WithSummary("Gets the costs of all resources with the consumption of their months");

        group.MapPost("", Create).WithName("Costs.Create")
            .RequireSpacePermission(SpacePermissions.Consumptions.Record)
            .WithRequestValidation<CreateCostRequest>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .WithSummary("Adds the cost of a resource for one or more months");

        group.MapPut("/{id:guid}", Update).WithName("Costs.Update")
            .RequireSpacePermission(SpacePermissions.Consumptions.Record)
            .WithRequestValidation<UpdateCostRequest>()
            .ProducesProblem(StatusCodes.Status404NotFound)
            .ProducesProblem(StatusCodes.Status409Conflict)
            .WithSummary("Changes period, amount and note of a cost");

        group.MapDelete("/{id:guid}", Delete).WithName("Costs.Delete")
            .RequireSpacePermission(SpacePermissions.Consumptions.Record)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .WithSummary("Deletes a cost");

        return builder;
    }

    private static async Task<Results<Ok<List<CostResponse>>, ProblemHttpResult>> List(ListHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<CostResponse>, ProblemHttpResult>> Create(
        CreateCostRequest request,
        CreateHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<CostResponse>, ProblemHttpResult>> Update(
        Guid id,
        UpdateCostRequest request,
        UpdateHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(id, request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> Delete(Guid id, DeleteHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(id, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.NoContent();
    }
}
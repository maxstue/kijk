using Kijk.Api.Authorization;
using Kijk.Api.Extensions;
using Kijk.Api.Models;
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
using Kijk.Domain.Authorization;
using Kijk.Shared;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kijk.Api.Endpoints;

/// <summary>
/// Endpoints for household todos.
/// </summary>
public sealed class TodosEndpoints : IEndpointGroup
{
    /// <inheritdoc />
    public IEndpointRouteBuilder MapEndpoints(IEndpointRouteBuilder builder)
    {
        var group = builder.MapSpaceGroup("todos")
            .WithTags("Todos")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted);

        group.MapGet("/", List).WithName("Todos.List").RequireSpacePermission(SpacePermissions.Todos.View).WithSummary("Gets the todos of the active space that still have a date");
        group.MapGet("/plan", Plan).WithName("Todos.Plan").RequireSpacePermission(SpacePermissions.Todos.View).WithSummary("Gets the open, expected and done todos per day");
        group.MapGet("/due", Due).WithName("Todos.Due").RequireSpacePermission(SpacePermissions.Todos.View).WithSummary("Gets the todos that are due today or overdue");
        group.MapGet("/{id:guid}", Details).WithName("Todos.Details").RequireSpacePermission(SpacePermissions.Todos.View).WithSummary("Gets a todo by id");
        group.MapPost("/", Create).WithName("Todos.Create").RequireSpacePermission(SpacePermissions.Todos.Manage).WithRequestValidation<CreateTodoRequest>().WithSummary("Creates a todo");
        group.MapPut("/{id:guid}", Update).WithName("Todos.Update").RequireSpacePermission(SpacePermissions.Todos.Manage).WithRequestValidation<UpdateTodoRequest>().WithSummary("Changes a todo");
        group.MapDelete("/{id:guid}", Delete).WithName("Todos.Delete").RequireSpacePermission(SpacePermissions.Todos.Manage).WithSummary("Deletes a todo with its history");
        group.MapPost("/{id:guid}/completions", Complete).WithName("Todos.Complete").RequireSpacePermission(SpacePermissions.Todos.Manage).WithSummary("Completes the next date of a todo");
        group.MapPost("/{id:guid}/skips", Skip).WithName("Todos.Skip").RequireSpacePermission(SpacePermissions.Todos.Manage).WithSummary("Skips the next date of a repeating todo");
        group.MapDelete("/{id:guid}/completions/{completionId:guid}", Reopen).WithName("Todos.Reopen").RequireSpacePermission(SpacePermissions.Todos.Manage).WithSummary("Undoes the latest completed or skipped date of a todo");

        return builder;
    }

    private static async Task<Results<Ok<List<TodoResponse>>, ProblemHttpResult>> List(
        DateOnly today,
        QueriesHandler handler,
        CancellationToken cancellationToken,
        Guid? personId = null)
    {
        var result = await handler.ListAsync(today, personId, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<List<TodoOccurrenceResponse>>, ProblemHttpResult>> Plan(
        DateOnly start,
        DateOnly end,
        DateOnly today,
        PlanHandler handler,
        CancellationToken cancellationToken,
        Guid? personId = null)
    {
        var result = await handler.HandleAsync(start, end, today, personId, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<List<DueTodoResponse>>, ProblemHttpResult>> Due(
        DateOnly today,
        DueHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(today, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<TodoResponse>, ProblemHttpResult>> Details(
        Guid id,
        DateOnly today,
        QueriesHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.DetailsAsync(id, today, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<Guid>, ProblemHttpResult>> Create(
        CreateTodoRequest request,
        CreateHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> Update(
        Guid id,
        UpdateTodoRequest request,
        UpdateHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(id, request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> Delete(Guid id, DeleteHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(id, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.NoContent();
    }

    private static async Task<Results<Ok<TodoCompletionResponse>, ProblemHttpResult>> Complete(
        Guid id,
        CompleteTodoRequest request,
        CompleteHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(id, request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<TodoCompletionResponse>, ProblemHttpResult>> Skip(
        Guid id,
        SkipTodoRequest request,
        SkipHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(id, request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> Reopen(
        Guid id,
        Guid completionId,
        ReopenHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(id, completionId, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.NoContent();
    }
}
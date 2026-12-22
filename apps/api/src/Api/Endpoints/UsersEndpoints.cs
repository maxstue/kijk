using Kijk.Api.Authorization;
using Kijk.Api.Extensions;
using Kijk.Api.Models;
using Kijk.Application.Users.AcceptInvitation;
using Kijk.Application.Users.CompleteOnboarding;
using Kijk.Application.Users.DeclineInvitation;
using Kijk.Application.Users.Delete;
using Kijk.Application.Users.Export;
using Kijk.Application.Users.Features;
using Kijk.Application.Users.Feedback;
using Kijk.Application.Users.Guide;
using Kijk.Application.Users.Invitations;
using Kijk.Application.Users.Me;
using Kijk.Application.Users.RequestDeletion;
using Kijk.Application.Users.SetDefaultSpace;
using Kijk.Application.Users.Shared;
using Kijk.Application.Users.Update;
using Kijk.Domain.Authorization;
using Kijk.Shared;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace Kijk.Api.Endpoints;

/// <summary>
/// Endpoints for users.
/// </summary>
public class UsersEndpoints : IEndpointGroup
{
    private const string CurrentUserOnly = "Only reads or changes the current user's own account.";
    private const string OwnExportOnly = "Every user may export the data they can already see; the handlers only find the current user's own exports.";
    private const string InvitedUserOnly = "The invited person is not a member of the space yet; the handler only finds invitations addressed to the current user.";

    /// <inheritdoc />
    public IEndpointRouteBuilder MapEndpoints(IEndpointRouteBuilder builder)
    {
        var group = builder.MapGroup("/users")
            .WithTags("Users");

        group.MapGet("/me/guide", Guide).WithName("Users.Guide")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(CurrentUserOnly)
            .WithSummary("Gets the current user's optional product introduction progress");

        group.MapPatch("/me/guide", UpdateGuide).WithName("Users.UpdateGuide")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(CurrentUserOnly)
            .WithSummary("Records a completed guide section or full tour");

        group.MapDelete("/me/guide", ResetGuide).WithName("Users.ResetGuide")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(CurrentUserOnly)
            .WithSummary("Resets the current user's introduction progress without changing account setup");

        group.MapGet("/me", Me).WithName("Users.Me")
            .WithoutSpacePermission(CurrentUserOnly)
            .WithSummary("Gets me");

        group.MapGet("/me/features", Features).WithName("Users.Features")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(CurrentUserOnly)
            .WithSummary("Gets the parts of Kijk that are switched on for the current user");

        group.MapGet("/me/invitations", Invitations).WithName("Users.Invitations")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(InvitedUserOnly)
            .WithSummary("Gets the current user's pending invitations to shared spaces");

        group.MapPost("/me/invitations/{invitationId:guid}/accept", AcceptInvitation).WithName("Users.AcceptInvitation")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(InvitedUserOnly)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .WithSummary("Accepts an invitation and joins the space; accepting again returns the same space");

        group.MapPost("/me/invitations/{invitationId:guid}/decline", DeclineInvitation).WithName("Users.DeclineInvitation")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(InvitedUserOnly)
            .ProducesProblem(StatusCodes.Status404NotFound)
            .WithSummary("Declines an invitation");

        group.MapPost("/me/feedback", Feedback).WithName("Users.Feedback")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission("Voluntary feedback is sent without account or space identifiers.")
            .WithRequestValidation<FeedbackRequest>()
            .WithSummary("Submits feedback independently of optional analytics consent");

        group.MapPut("/me", Update).WithName("Users.Update")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(CurrentUserOnly)
            .WithRequestValidation<UpdateUserRequest>()
            .WithSummary("Updates the current user");

        group.MapPut("/default-space", SetDefaultSpace).WithName("Users.SetDefaultSpace")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission("Any member may open a space they belong to first; the handler checks the membership.")
            .WithSummary("Sets or clears the space the app opens first");

        group.MapPost("/me/deletion", RequestDeletion).WithName("Users.RequestDeletion")
            .WithoutSpacePermission("Deletes only the current user's own account and data.")
            .WithSummary("Deletes the current user's account and all their data in the background");

        group.MapPost("/me/export", RequestExport).WithName("Users.RequestExport")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(OwnExportOnly)
            .WithSummary("Starts exporting all data the current user may see in the background; an open export is returned instead of starting a second one");

        group.MapGet("/me/export", LatestExport).WithName("Users.LatestExport")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(OwnExportOnly)
            .WithSummary("Gets the state of the current user's latest data export");

        group.MapGet("/me/export/{exportId:guid}/download", DownloadExport).WithName("Users.DownloadExport")
            .RequireAuthorization(AppConstants.Policies.OnboardingCompleted)
            .WithoutSpacePermission(OwnExportOnly)
            .Produces<byte[]>(StatusCodes.Status200OK, contentType: "application/zip")
            .ProducesProblem(StatusCodes.Status404NotFound)
            .WithSummary("Downloads a finished data export of the current user as ZIP");

        group.MapPut("/onboarding", CompleteOnboarding).WithName("Users.CompleteOnboarding")
            .WithoutSpacePermission("Onboarding creates the user's personal space.")
            .WithRequestValidation<WelcomeUserRequest>()
            .WithSummary("Completes onboarding and creates the Kijk account when needed");

        return builder;
    }

    private static async Task<Results<Ok<GuideResponse>, ProblemHttpResult>> Guide(GuideHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.ReadAsync(cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<GuideResponse>, ProblemHttpResult>> ResetGuide(GuideHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.ResetAsync(cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<GuideResponse>, ProblemHttpResult>> UpdateGuide(UpdateGuideRequest request, GuideHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.UpdateAsync(request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    /// <summary>
    /// Gets the current user.
    /// </summary>
    /// <param name="handler">The handler.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The result, or a problem response on failure.</returns>
    private static async Task<Results<Ok<CurrentUserResponse>, ProblemHttpResult>> Me(MeHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    /// <summary>
    /// Gets the parts of Kijk that are switched on for the current user, as the API enforces them.
    /// </summary>
    /// <param name="handler">The handler.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The switched-on parts.</returns>
    private static async Task<Ok<FeaturesResponse>> Features(FeaturesHandler handler, CancellationToken cancellationToken) =>
        TypedResults.Ok(await handler.HandleAsync(cancellationToken));

    /// <summary>
    /// Updates the current user.
    /// </summary>
    /// <param name="request">The request body.</param>
    /// <param name="handler">The handler.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The result, or a problem response on failure.</returns>
    private static async Task<Results<Ok<UserResponse>, ProblemHttpResult>> Update(UpdateUserRequest request, UpdateHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    /// <summary>
    /// Registers a new user and sets some default values.
    /// </summary>
    /// <param name="request">The request body.</param>
    /// <param name="handler">The handler.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The result, or a problem response on failure.</returns>
    private static async Task<Results<Ok<CurrentUserResponse>, ProblemHttpResult>> CompleteOnboarding([FromBody] WelcomeUserRequest request, CompleteOnboardingHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<Ok<CurrentUserResponse>, ProblemHttpResult>> SetDefaultSpace(
        SetDefaultSpaceRequest request,
        SetDefaultSpaceHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(request, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Ok<IReadOnlyList<ReceivedInvitationResponse>>> Invitations(InvitationsHandler handler, CancellationToken cancellationToken) =>
        TypedResults.Ok(await handler.HandleAsync(cancellationToken));

    private static async Task<Results<Ok<AcceptInvitationResponse>, ProblemHttpResult>> AcceptInvitation(
        Guid invitationId,
        AcceptInvitationHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(invitationId, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> DeclineInvitation(
        Guid invitationId,
        DeclineInvitationHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(invitationId, cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.NoContent();
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> Feedback(
        FeedbackRequest request, [FromServices] IFeedbackSender sender, CancellationToken cancellationToken) =>
        await sender.SendAsync(request.Message, cancellationToken)
            ? TypedResults.NoContent()
            : TypedResults.Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: "Feedback could not be delivered. Please try again later.");

    private static async Task<Results<Accepted, ProblemHttpResult>> RequestDeletion(RequestDeletionHandler handler, CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(cancellationToken);
        return result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Accepted((string?)null);
    }

    private static async Task<Accepted<DataExportResponse>> RequestExport(RequestExportHandler handler, CancellationToken cancellationToken) =>
        TypedResults.Accepted((string?)null, await handler.HandleAsync(cancellationToken));

    private static async Task<Ok<LatestDataExportResponse>> LatestExport(LatestExportHandler handler, CancellationToken cancellationToken) =>
        TypedResults.Ok(await handler.HandleAsync(cancellationToken));

    private static async Task<Results<FileContentHttpResult, ProblemHttpResult>> DownloadExport(
        Guid exportId,
        DownloadExportHandler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.HandleAsync(exportId, cancellationToken);
        return result.IsError
            ? TypedResults.Problem(result.Error.ToProblemDetails())
            : TypedResults.File(result.Value.Content, "application/zip", result.Value.FileName);
    }
}
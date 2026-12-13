using System.Diagnostics;
using Kijk.Shared;
using Microsoft.AspNetCore.Http.Features;

namespace Kijk.Api.Middleware;

/// <summary>
/// Exposes the request's trace id in the response header and problem details, so a reported id leads straight to the
/// trace, its logs and errors in Sentry and PostHog. A trace id header sent by the client is ignored.
/// </summary>
public class TraceIdMiddleware : IMiddleware
{
    /// <summary>Gets the W3C trace id of the request, or its request id without a trace.</summary>
    /// <param name="context">The HTTP context.</param>
    /// <returns>The trace id.</returns>
    public static string Get(HttpContext context) =>
        context.Features.Get<IHttpActivityFeature>()?.Activity is { IdFormat: ActivityIdFormat.W3C } activity
            ? activity.TraceId.ToHexString()
            : context.TraceIdentifier;

    /// <inheritdoc />
    public Task InvokeAsync(HttpContext context, RequestDelegate next)
    {
        // Set when the response starts, because the exception handler clears the headers of failed requests.
        context.Response.OnStarting(() =>
        {
            context.Response.Headers[AppConstants.TraceId] = Get(context);
            return Task.CompletedTask;
        });
        return next(context);
    }
}
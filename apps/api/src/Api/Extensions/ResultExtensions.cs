using Kijk.Shared;
using Microsoft.AspNetCore.Http.HttpResults;

namespace Kijk.Api.Extensions;

/// <summary>Turns the <see cref="Result{TValue}" /> of a handler into an HTTP response.</summary>
public static class ResultExtensions
{
    /// <summary>Responds with the value, or with the problem details of the error.</summary>
    /// <param name="result">The result of a handler.</param>
    /// <typeparam name="TValue">The type of the value.</typeparam>
    /// <returns>The response.</returns>
    public static Results<Ok<TValue>, ProblemHttpResult> ToOk<TValue>(this Result<TValue> result) =>
        result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.Ok(result.Value);

    /// <summary>Responds without content, or with the problem details of the error.</summary>
    /// <param name="result">The result of a handler.</param>
    /// <typeparam name="TValue">The type of the value, which is not sent.</typeparam>
    /// <returns>The response.</returns>
    public static Results<NoContent, ProblemHttpResult> ToNoContent<TValue>(this Result<TValue> result) =>
        result.IsError ? TypedResults.Problem(result.Error.ToProblemDetails()) : TypedResults.NoContent();
}

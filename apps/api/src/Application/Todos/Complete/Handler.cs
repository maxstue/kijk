using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Shared;

namespace Kijk.Application.Todos.Complete;

/// <summary>Completes or skips the next date of a todo.</summary>
public sealed class CompleteHandler(IAppDbContext dbContext, CurrentUser currentUser, TodoStore store, TimeProvider timeProvider)
{
    /// <summary>Closes the open date and moves on to the next one.</summary>
    /// <param name="id">The todo id.</param>
    /// <param name="request">The date.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The completion.</returns>
    public async Task<Result<TodoCompletionResponse>> HandleAsync(Guid id, CompleteTodoRequest request, CancellationToken cancellationToken)
    {
        if (ClientToday.Validate(request.Today, timeProvider) is { } error)
        {
            return error;
        }

        await using var transaction = await store.BeginAsync(cancellationToken);
        if (await store.AuthorizeAsync(cancellationToken) is { } denied)
        {
            return denied;
        }

        if (await store.FindAsync(id, cancellationToken) is not { } todo)
        {
            return Error.NotFound("Todo could not be found");
        }

        if (todo.DueOn != request.DueOn)
        {
            return Error.Conflict("The todo has changed in the meantime");
        }

        if (request.Skip && todo.Schedule is null)
        {
            return Error.Validation("Only repeating todos can be skipped");
        }

        var completion = request.Skip ? todo.Skip(currentUser.Id, request.Today) : todo.Complete(currentUser.Id, request.Today);
        dbContext.TodoCompletions.Add(completion);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return new TodoCompletionResponse(completion.Id, todo.DueOn);
    }
}
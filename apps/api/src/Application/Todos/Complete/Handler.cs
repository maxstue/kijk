using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Shared;

namespace Kijk.Application.Todos.Complete;

/// <summary>Completes the next date of a todo.</summary>
public sealed class CompleteHandler(IAppDbContext dbContext, CurrentUser currentUser, TodoStore store, TimeProvider timeProvider)
{
    /// <summary>Marks the open date as done and moves on to the next one.</summary>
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

        var started = await store.BeginAsync(cancellationToken);
        if (started.IsError)
        {
            return started.Error;
        }

        await using var transaction = started.Value;
        var found = await store.FindWithDateAsync(id, request.DueOn, cancellationToken);
        if (found.IsError)
        {
            return found.Error;
        }

        var todo = found.Value;
        var completion = todo.Complete(currentUser.Id, request.Today);
        dbContext.TodoCompletions.Add(completion);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return new TodoCompletionResponse(completion.Id, todo.DueOn);
    }
}
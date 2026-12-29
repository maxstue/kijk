using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Shared;

namespace Kijk.Application.Todos.Update;

/// <summary>Changes todos of the active space.</summary>
public sealed class UpdateHandler(IAppDbContext dbContext, TodoStore store, TimeProvider timeProvider)
{
    /// <summary>Changes a todo.</summary>
    /// <param name="id">The todo id.</param>
    /// <param name="request">The new settings.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The changed todo.</returns>
    public async Task<Result<TodoResponse>> HandleAsync(Guid id, UpdateTodoRequest request, CancellationToken cancellationToken)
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

        if (!await store.AreMembersAsync(request.AssigneeIds, cancellationToken))
        {
            return Error.Validation("Only members of the space can be assigned");
        }

        todo.Update(((ITodoRequest)request).ToSettings());
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return todo.ToResponse(request.Today);
    }
}
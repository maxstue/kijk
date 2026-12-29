using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Todos.Create;

/// <summary>Creates todos in the active space.</summary>
public sealed class CreateHandler(IAppDbContext dbContext, CurrentUser currentUser, TodoStore store, TimeProvider timeProvider)
{
    /// <summary>Creates a todo. The first assigned member starts.</summary>
    /// <param name="request">The todo.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The created todo.</returns>
    public async Task<Result<TodoResponse>> HandleAsync(CreateTodoRequest request, CancellationToken cancellationToken)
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

        if (!await store.AreMembersAsync(request.AssigneeIds, cancellationToken))
        {
            return Error.Validation("Only members of the space can be assigned");
        }

        var todo = Todo.Create(currentUser.ActiveSpaceId!.Value, ((ITodoRequest)request).ToSettings());
        dbContext.Todos.Add(todo);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return todo.ToResponse(request.Today);
    }
}
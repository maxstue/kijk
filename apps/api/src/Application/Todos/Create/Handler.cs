using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Todos.Create;

/// <summary>Creates todos in the active space.</summary>
public sealed class CreateHandler(IAppDbContext dbContext, CurrentUser currentUser, TodoStore store)
{
    /// <summary>Creates a todo. The first assigned member starts.</summary>
    /// <param name="request">The todo.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The id of the created todo.</returns>
    public async Task<Result<Guid>> HandleAsync(CreateTodoRequest request, CancellationToken cancellationToken)
    {
        var started = await store.BeginAsync(cancellationToken);
        if (started.IsError)
        {
            return started.Error;
        }

        await using var transaction = started.Value;
        if (!await store.AreMembersAsync(request.AssigneeIds, cancellationToken))
        {
            return Error.Validation("Only members of the space can be assigned");
        }

        var todo = Todo.Create(currentUser.ActiveSpaceId!.Value, new TodoSettings(request.Name.Trim(), request.DueOn, request.Repeat?.Interval, request.Repeat?.Unit, request.AssigneeIds));
        dbContext.Todos.Add(todo);
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return todo.Id;
    }
}
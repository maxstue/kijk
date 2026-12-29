using Kijk.Application.Shared.Persistence;
using Kijk.Application.Todos.Shared;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Todos.Update;

/// <summary>Changes todos of the active space.</summary>
public sealed class UpdateHandler(IAppDbContext dbContext, TodoStore store)
{
    /// <summary>Changes a todo.</summary>
    /// <param name="id">The todo id.</param>
    /// <param name="request">The new settings.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns><see langword="true" />, or an error.</returns>
    public async Task<Result<bool>> HandleAsync(Guid id, UpdateTodoRequest request, CancellationToken cancellationToken)
    {
        var started = await store.BeginAsync(cancellationToken);
        if (started.IsError)
        {
            return started.Error;
        }

        await using var transaction = started.Value;
        var found = await store.FindWithDateAsync(id, request.CurrentDueOn, cancellationToken);
        if (found.IsError)
        {
            return found.Error;
        }

        if (!await store.AreMembersAsync(request.AssigneeIds, cancellationToken))
        {
            return Error.Validation("Only members of the space can be assigned");
        }

        found.Value.Update(new TodoSettings(request.Name.Trim(), request.DueOn, request.Repeat?.Interval, request.Repeat?.Unit, request.AssigneeIds));
        await dbContext.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return true;
    }
}
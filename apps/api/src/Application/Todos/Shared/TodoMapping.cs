using Kijk.Domain.Entities;
using Riok.Mapperly.Abstractions;

namespace Kijk.Application.Todos.Shared;

/// <summary>Maps loaded todos to responses. The people need the assignees with their users.</summary>
[Mapper]
internal static partial class TodoMapping
{
    public static TodoResponse ToResponse(this Todo todo, DateOnly today) =>
        new(todo.Id, todo.Name, todo.DueOn, todo.DueOn < today,
            todo.Schedule is { } schedule ? new TodoRepeat(schedule.Interval, schedule.Unit) : null,
            [.. todo.Assignees.OrderBy(item => item.Position).Select(item => ToPerson(item.User))],
            todo.FindPerson(todo.NextUserId));

    public static TodoPersonResponse? FindPerson(this Todo todo, Guid? userId) =>
        todo.Assignees.FirstOrDefault(item => item.UserId == userId) is { } assignee ? ToPerson(assignee.User) : null;

    public static partial TodoPersonResponse ToPerson(User user);
}
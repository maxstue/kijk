using Kijk.Application.Shared.Finances;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Resources;
using Kijk.Shared;

namespace Kijk.Application.Users.Export;

/// <summary>
/// Collects everything a user may see: their account, their memberships and the data of each space. Finance data goes
/// through the same visibility queries as the app, so private data of other members never enters an export.
/// </summary>
public sealed class ExportCollector(IAppDbContext dbContext, TimeProvider timeProvider)
{
    /// <summary>Collects the data of a user.</summary>
    /// <param name="userId">The user.</param>
    /// <param name="cancellationToken">A token to cancel the operation.</param>
    /// <returns>The data, or <see langword="null" /> when the user no longer exists.</returns>
    public async Task<ExportArchive?> CollectAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await dbContext.Users.AsNoTracking().FirstOrDefaultAsync(item => item.Id == userId, cancellationToken);
        if (user is null)
        {
            return null;
        }

        var memberships = await dbContext.UserSpaces
            .AsNoTracking()
            .Where(link => link.UserId == userId)
            .OrderByDescending(link => link.Space.IsPersonal)
            .ThenBy(link => link.CreatedAt)
            .ToExport()
            .ToListAsync(cancellationToken);

        var spaces = new List<ExportedSpaceData>(memberships.Count);
        foreach (var membership in memberships)
        {
            // Background jobs have no request user, so the visibility queries get the user per space.
            var member = new CurrentUser
            {
                User = new SimpleAuthUser(user.Id, user.AuthId, membership.Id, user.Name, user.Email, user.OnboardingCompletedAt is not null)
            };
            spaces.Add(await CollectSpaceAsync(membership, member, cancellationToken));
        }

        return new ExportArchive(timeProvider.GetUtcNow().UtcDateTime, user.ToExport(), spaces);
    }

    private async Task<ExportedSpaceData> CollectSpaceAsync(ExportedSpace space, CurrentUser member, CancellationToken cancellationToken)
    {
        var resources = dbContext.GetUserAvailableResources(member).AsNoTracking();
        var unitIds = resources.Select(item => item.UnitId);
        return new ExportedSpaceData(
            space,
            await dbContext.Units.AsNoTracking().Where(item => unitIds.Contains(item.Id)).OrderBy(item => item.Name)
                .ToExport().ToListAsync(cancellationToken),
            await resources.OrderBy(item => item.Name).ToExport().ToListAsync(cancellationToken),
            await dbContext.Meters.AsNoTracking().Where(item => item.SpaceId == space.Id)
                .OrderBy(item => item.Resource.Name).ThenBy(item => item.Room).ThenBy(item => item.Name).ToExport().ToListAsync(cancellationToken),
            await dbContext.Consumptions.AsNoTracking().Where(item => item.SpaceId == space.Id)
                .OrderBy(item => item.Date).ThenBy(item => item.CreatedAt).ToExport().ToListAsync(cancellationToken),
            await dbContext.ResourceCosts.AsNoTracking().Where(item => item.SpaceId == space.Id)
                .OrderBy(item => item.Start).ThenBy(item => item.Resource.Name).ToExport().ToListAsync(cancellationToken),
            await dbContext.Limits.AsNoTracking().Where(item => item.SpaceId == space.Id)
                .OrderBy(item => item.Name).ToExport().ToListAsync(cancellationToken),
            await dbContext.Todos.AsNoTracking().Where(item => item.SpaceId == space.Id)
                .OrderBy(item => item.Name).ThenBy(item => item.Id)
                .Select(item => new ExportedTodo(item.Id, item.Name, item.DueOn, item.RepeatInterval, item.RepeatUnit,
                    item.Assignees.Any(assignee => assignee.UserId == member.Id), item.NextUserId == member.Id))
                .ToListAsync(cancellationToken),
            await dbContext.TodoCompletions.AsNoTracking().Where(item => item.Todo.SpaceId == space.Id)
                .OrderBy(item => item.CompletedOn).ThenBy(item => item.CreatedAt)
                .Select(item => new ExportedTodoCompletion(item.TodoId, item.Todo.Name, item.DueOn, item.CompletedOn, item.IsSkipped,
                    item.CompletedById == member.Id))
                .ToListAsync(cancellationToken),
            await dbContext.GetAvailableCategories(member).AsNoTracking()
                .OrderBy(item => item.Name).ToExport().ToListAsync(cancellationToken),
            await dbContext.GetVisibleBudgets(member).AsNoTracking()
                .OrderBy(item => item.ValidFrom).ThenBy(item => item.Category.Name).ToExport().ToListAsync(cancellationToken),
            await dbContext.GetSpaceAccounts(member).AsNoTracking()
                .OrderBy(item => item.Name).ToExport().ToListAsync(cancellationToken),
            await dbContext.GetVisibleTransactions(member).AsNoTracking()
                .OrderBy(item => item.BookingDate).ThenBy(item => item.CreatedAt).ToExport().ToListAsync(cancellationToken),
            await dbContext.GetVisibleRules(member).AsNoTracking()
                .OrderBy(item => item.Label).ToExport().ToListAsync(cancellationToken),
            await dbContext.GetVisibleImports(member).AsNoTracking()
                .OrderBy(item => item.CreatedAt).ToExport().ToListAsync(cancellationToken));
    }
}
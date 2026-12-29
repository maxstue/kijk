using System.Net;
using Kijk.Domain.Catalogs;
using Kijk.Domain.Entities;
using Kijk.Domain.ValueObjects;
using Kijk.IntegrationTests.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;

namespace Kijk.IntegrationTests.Http;

// Leaving a shared space and removing members keep the shared data for the others and never leave a space without an admin.
[NotInParallel]
public class SpaceMembershipHttpTests
{
    private static readonly Guid GroceriesId = SystemCategories.All.Single(category => category.Name == "Groceries").Id;
    private static readonly DateTime October = new(2026, 10, 1, 0, 0, 0, DateTimeKind.Utc);

    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task LeavingDeletesPrivateDataAndHandsSharedDataToTheAdmin()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Member.AuthId);

        using var response = await host.Client.PostAsync($"/api/spaces/{seed.SharedSpaceId}/leave", null);

        await Assert.That(response.StatusCode).IsEqualTo(HttpStatusCode.NoContent);
        await AssertMemberWasTakenOutAsync(seed);
    }

    [Test]
    public async Task AnAdminRemovesAMemberWithTheirPrivateData()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Admin.AuthId);

        using var response = await host.Client.DeleteAsync($"/api/spaces/{seed.SharedSpaceId}/members/{seed.Member.Id}");

        await Assert.That(response.StatusCode).IsEqualTo(HttpStatusCode.NoContent);
        await AssertMemberWasTakenOutAsync(seed);
    }

    [Test]
    [Arguments("Member")]
    [Arguments("Viewer")]
    public async Task OnlyAdminsCanRemoveMembers(string role)
    {
        var seed = await SeedAsync();
        var other = await AddMemberAsync(seed.SharedSpaceId, "other", role);
        await using var host = await SpaceApiHost.StartAsync(other.AuthId);

        using var response = await host.Client.DeleteAsync($"/api/spaces/{seed.SharedSpaceId}/members/{seed.Member.Id}");

        await Assert.That(response.StatusCode).IsEqualTo(HttpStatusCode.Forbidden);
        await using var verification = PostgreSqlTestDatabase.CreateDbContext();
        await Assert.That(await verification.UserSpaces.CountAsync(link => link.SpaceId == seed.SharedSpaceId)).IsEqualTo(3);
    }

    [Test]
    public async Task TheLastAdminCannotLeaveAndNobodyLeavesTheirPersonalSpace()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Admin.AuthId);

        using var leaveShared = await host.Client.PostAsync($"/api/spaces/{seed.SharedSpaceId}/leave", null);
        using var leavePersonal = await host.Client.PostAsync($"/api/spaces/{seed.AdminPersonalSpaceId}/leave", null);
        using var removeSelf = await host.Client.DeleteAsync($"/api/spaces/{seed.SharedSpaceId}/members/{seed.Admin.Id}");
        using var leaveForeign = await host.Client.PostAsync($"/api/spaces/{seed.MemberPersonalSpaceId}/leave", null);

        await Assert.That(leaveShared.StatusCode).IsEqualTo(HttpStatusCode.Conflict);
        await Assert.That(leavePersonal.StatusCode).IsEqualTo(HttpStatusCode.Conflict);
        await Assert.That(removeSelf.StatusCode).IsEqualTo(HttpStatusCode.BadRequest);
        await Assert.That(leaveForeign.StatusCode).IsEqualTo(HttpStatusCode.NotFound);
        await using var verification = PostgreSqlTestDatabase.CreateDbContext();
        await Assert.That(await verification.UserSpaces.CountAsync(link => link.UserId == seed.Admin.Id)).IsEqualTo(2);
    }

    [Test]
    public async Task TwoAdminsLeavingAtTheSameTimeKeepOneAdmin()
    {
        var seed = await SeedAsync();
        var secondAdmin = await AddMemberAsync(seed.SharedSpaceId, "second-admin", "Admin");
        await using var host = await SpaceApiHost.StartAsync(seed.Admin.AuthId);
        using var secondClient = host.CreateClient(secondAdmin.AuthId);

        var responses = await Task.WhenAll(
            host.Client.PostAsync($"/api/spaces/{seed.SharedSpaceId}/leave", null),
            secondClient.PostAsync($"/api/spaces/{seed.SharedSpaceId}/leave", null));
        var statuses = responses.Select(response => response.StatusCode).Order().ToArray();
        foreach (var response in responses)
        {
            response.Dispose();
        }

        await Assert.That(statuses).IsEquivalentTo(new[] { HttpStatusCode.NoContent, HttpStatusCode.Conflict });
        await using var verification = PostgreSqlTestDatabase.CreateDbContext();
        var admins = await verification.UserSpaces
            .CountAsync(link => link.SpaceId == seed.SharedSpaceId && link.Role.Name == "Admin");
        await Assert.That(admins).IsEqualTo(1);
    }

    private static async Task AssertMemberWasTakenOutAsync(Seed seed)
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        // The member and their private data are gone from the space; their personal space stays.
        await Assert.That(await dbContext.UserSpaces.AnyAsync(link => link.SpaceId == seed.SharedSpaceId && link.UserId == seed.Member.Id)).IsFalse();
        await Assert.That(await dbContext.UserSpaces.AnyAsync(link => link.SpaceId == seed.MemberPersonalSpaceId && link.UserId == seed.Member.Id)).IsTrue();
        await Assert.That(await dbContext.Accounts.AnyAsync(item => item.Id == seed.PrivateAccountId)).IsFalse();
        await Assert.That(await dbContext.Transactions.AnyAsync(item => item.Counterparty == "Private shop")).IsFalse();
        await Assert.That(await dbContext.Budgets.AnyAsync(item => item.OwnerId == seed.Member.Id)).IsFalse();
        // Their pending invitation no longer reaches anybody.
        var invitation = await dbContext.SpaceInvitations.SingleAsync(item => item.Id == seed.InvitationId);
        await Assert.That(invitation.RevokedAt).IsNotNull();

        // Shared data stays and now belongs to the admin, who keeps their role.
        var shared = await dbContext.Transactions.SingleAsync(item => item.Counterparty == "Shared shop");
        var budget = await dbContext.Budgets.SingleAsync(item => item.SpaceId == seed.SharedSpaceId);
        var admin = await dbContext.UserSpaces.Include(link => link.Role).SingleAsync(link => link.SpaceId == seed.SharedSpaceId);
        await Assert.That(shared.CreatedById).IsEqualTo(seed.Admin.Id);
        await Assert.That(budget.CreatedById).IsEqualTo(seed.Admin.Id);
        await Assert.That(admin.UserId).IsEqualTo(seed.Admin.Id);
        await Assert.That(admin.Role.Name).IsEqualTo("Admin");

        // Their turn passes on, and the history of the todo stays without them.
        var todo = await dbContext.Todos.Include(item => item.Assignees).Include(item => item.Completions).SingleAsync();
        await Assert.That(todo.NextUserId).IsEqualTo(seed.Admin.Id);
        await Assert.That(todo.Assignees.Single().UserId).IsEqualTo(seed.Admin.Id);
        await Assert.That(todo.Completions.Single() is { CompletedById: null, AssigneeId: null }).IsTrue();
    }

    private static async Task<Seed> SeedAsync()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var adminRole = await dbContext.Roles.SingleAsync(item => item.Name == "Admin");
        var memberRole = await dbContext.Roles.SingleAsync(item => item.Name == "Member");
        var groceries = await dbContext.Categories.SingleAsync(item => item.Id == GroceriesId);
        var admin = CreateUser("space-admin");
        var member = CreateUser("space-member");

        var adminPersonal = Space.CreatePersonal();
        var memberPersonal = Space.CreatePersonal();
        var shared = Space.Create("Shared");
        admin.UserSpaces.Add(UserSpace.Create(admin, adminPersonal, adminRole));
        admin.UserSpaces.Add(UserSpace.Create(admin, shared, adminRole));
        member.UserSpaces.Add(UserSpace.Create(member, memberPersonal, adminRole));
        var memberShared = UserSpace.Create(member, shared, memberRole);
        memberShared.SetDefault(true);
        member.UserSpaces.Add(memberShared);
        dbContext.AddRange(admin, member);
        // The private account only knows its owner's id, so the users must exist first.
        await dbContext.SaveChangesAsync();

        var sharedAccount = Account.Create("Joint", null, shared);
        var privateAccount = Account.Create("Mine", null, shared);
        privateAccount.SetOwner(member.Id);
        var sharedBooking = Transaction.Create(new TransactionDetails(October, -10m, "Shared shop", null, TransactionStatus.Booked, false), sharedAccount, member, shared);
        var privateBooking = Transaction.Create(new TransactionDetails(October, -20m, "Private shop", null, TransactionStatus.Booked, false), privateAccount, member, shared);
        var sharedBudget = Budget.Create(300m, new MonthYear(October), true, groceries, member, shared);
        var privateBudget = Budget.Create(100m, new MonthYear(October), true, groceries, member, shared, Visibility.Private);
        var invitation = SpaceInvitation.ForIdentity(shared, memberRole, member, "friend-auth", "friend#0001", DateTime.UtcNow);

        dbContext.AddRange(sharedAccount, privateAccount, sharedBooking, privateBooking, sharedBudget, privateBudget, invitation);
        await dbContext.SaveChangesAsync();
        // Skipping keeps the turn with the member.
        var todo = Todo.Create(shared.Id, new TodoSettings("Clean bathroom", new DateOnly(2026, 10, 1), 1, TodoRepeatUnit.Week, [member.Id, admin.Id]));
        dbContext.Add(todo);
        dbContext.Add(todo.Skip(member.Id, new DateOnly(2026, 10, 1)));
        await dbContext.SaveChangesAsync();
        return new Seed(admin, member, adminPersonal.Id, memberPersonal.Id, shared.Id, privateAccount.Id, invitation.Id);
    }

    private static async Task<User> AddMemberAsync(Guid spaceId, string name, string role)
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var space = await dbContext.Spaces.SingleAsync(item => item.Id == spaceId);
        var user = CreateUser(name);
        user.UserSpaces.Add(UserSpace.Create(user, space, await dbContext.Roles.SingleAsync(item => item.Name == role)));
        dbContext.Add(user);
        await dbContext.SaveChangesAsync();
        return user;
    }

    private static User CreateUser(string name)
    {
        var user = User.Init($"{name}-auth", name, $"{name}@example.test");
        user.CompleteOnboarding(name, AnalyticsConsent.Declined, DateTime.UtcNow);
        return user;
    }

    private sealed record Seed(
        User Admin,
        User Member,
        Guid AdminPersonalSpaceId,
        Guid MemberPersonalSpaceId,
        Guid SharedSpaceId,
        Guid PrivateAccountId,
        Guid InvitationId);
}
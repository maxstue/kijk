using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Kijk.Application.Todos.Complete;
using Kijk.Application.Todos.Create;
using Kijk.Application.Todos.Shared;
using Kijk.Application.Todos.Skip;
using Kijk.Application.Todos.Update;
using Kijk.Domain.Entities;
using Kijk.IntegrationTests.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;
using TUnit.Assertions.Enums;

namespace Kijk.IntegrationTests.Http;

[NotInParallel]
public class TodoHttpTests
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow);
    private static readonly TodoRepeat Weekly = new(1, TodoRepeatUnit.Week);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task MembersPlanCompleteSkipAndUndoARotation()
    {
        var seed = await SeedAsync("Member");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{seed.SpaceId}/todos";
        var due = Today.AddDays(-2);

        var todo = await CreateAsync(host.Client, url, new CreateTodoRequest(" Clean bathroom ", due, Weekly, [seed.ActorId, seed.OtherId]));
        await Assert.That(todo is { Name: "Clean bathroom", IsOverdue: true, NextPerson.Name: "Actor" }).IsTrue();
        await Assert.That(todo.Assignees.Select(item => item.Id)).IsEquivalentTo([seed.ActorId, seed.OtherId]);

        await Assert.That((await PlanAsync(host.Client, url)).All(item => item.IsRepeating)).IsTrue();
        // The overdue date is shown today, the expected ones follow the rhythm and the turns.
        await Assert.That(Summary(await PlanAsync(host.Client, url))).IsEquivalentTo(
        [
            (Today, due, TodoStatus.Overdue, "Actor"),
            (due.AddDays(7), due.AddDays(7), TodoStatus.Planned, "Other"),
            (due.AddDays(14), due.AddDays(14), TodoStatus.Planned, "Actor")
        ]);
        await Assert.That(Summary(await PlanAsync(host.Client, url, seed.OtherId))).IsEquivalentTo([(due.AddDays(7), due.AddDays(7), TodoStatus.Planned, "Other")]);

        using var other = host.CreateClient("other-auth");
        var completion = await CompleteAsync(other, $"{url}/{todo.Id}", due);
        await Assert.That(completion.NextDueOn).IsEqualTo(due.AddDays(7));
        await AssertStatusAsync(HttpStatusCode.Conflict, host.Client.PostAsJsonAsync($"{url}/{todo.Id}/completions", new CompleteTodoRequest(due, Today)));

        var plan = await PlanAsync(host.Client, url);
        await Assert.That(Summary(plan)).IsEquivalentTo(
        [
            (Today, due, TodoStatus.Done, "Other"),
            (due.AddDays(7), due.AddDays(7), TodoStatus.Open, "Other"),
            (due.AddDays(14), due.AddDays(14), TodoStatus.Planned, "Actor")
        ]);
        await Assert.That(plan[0].CompletionId).IsEqualTo(completion.Id);
        await Assert.That(plan[0].CanReopen).IsTrue();

        // Skipping keeps the turn, and only the latest completion can be undone.
        var skipped = await SkipAsync(host.Client, $"{url}/{todo.Id}", due.AddDays(7));
        var details = await DetailsAsync(host.Client, url, todo.Id);
        await Assert.That(details is { NextPerson.Name: "Other", IsOverdue: false }).IsTrue();
        await Assert.That(details.DueOn).IsEqualTo(due.AddDays(14));
        await Assert.That((await PlanAsync(host.Client, url))[0].CanReopen).IsFalse();
        await AssertStatusAsync(HttpStatusCode.Conflict, host.Client.DeleteAsync($"{url}/{todo.Id}/completions/{completion.Id}"));
        await AssertStatusAsync(HttpStatusCode.NotFound, host.Client.DeleteAsync($"{url}/{todo.Id}/completions/{Guid.NewGuid()}"));
        await AssertStatusAsync(HttpStatusCode.NoContent, host.Client.DeleteAsync($"{url}/{todo.Id}/completions/{skipped.Id}"));
        await AssertStatusAsync(HttpStatusCode.NoContent, host.Client.DeleteAsync($"{url}/{todo.Id}/completions/{completion.Id}"));

        var list = await ListAsync(host.Client, url);
        await Assert.That(list.Single().DueOn).IsEqualTo(due);
        await Assert.That(list.Single().NextPerson!.Name).IsEqualTo("Actor");
    }

    [Test]
    public async Task SingleTodosLeaveTheListOnceTheyAreDone()
    {
        var seed = await SeedAsync("Admin");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{seed.SpaceId}/todos";
        var todo = await CreateAsync(host.Client, url, new CreateTodoRequest("Call the plumber", Today, null, []));

        await AssertStatusAsync(HttpStatusCode.BadRequest, host.Client.PostAsJsonAsync($"{url}/{todo.Id}/skips", new SkipTodoRequest(Today, Today)));
        var completion = await CompleteAsync(host.Client, $"{url}/{todo.Id}", Today);

        await Assert.That(completion.NextDueOn).IsNull();
        await Assert.That(await ListAsync(host.Client, url)).IsEmpty();
        await Assert.That(Summary(await PlanAsync(host.Client, url))).IsEquivalentTo([(Today, Today, TodoStatus.Done, "Actor")]);

        // The history goes with the todo.
        await AssertStatusAsync(HttpStatusCode.NoContent, host.Client.DeleteAsync($"{url}/{todo.Id}"));
        await Assert.That(await PlanAsync(host.Client, url)).IsEmpty();
    }

    [Test]
    public async Task ChangesAreCheckedAndStayInTheirSpace()
    {
        var seed = await SeedAsync("Admin");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{seed.SpaceId}/todos";
        var valid = new CreateTodoRequest("Clean bathroom", Today, Weekly, [seed.ActorId]);
        var todo = await CreateAsync(host.Client, url, valid);

        CreateTodoRequest[] invalid =
        [
            valid with { Name = " " },
            valid with { Name = new string('x', 101) },
            valid with { Repeat = new TodoRepeat(0, TodoRepeatUnit.Day) },
            valid with { Repeat = new TodoRepeat(100, TodoRepeatUnit.Day) },
            valid with { AssigneeIds = [seed.ActorId, seed.ActorId] },
            valid with { AssigneeIds = [seed.StrangerId] },
            valid with { DueOn = new DateOnly(1999, 1, 1) }
        ];
        foreach (var request in invalid)
        {
            await AssertStatusAsync(HttpStatusCode.BadRequest, host.Client.PostAsJsonAsync(url, request, Json));
            var update = new UpdateTodoRequest(request.Name, Today, request.DueOn, request.Repeat, request.AssigneeIds);
            await AssertStatusAsync(HttpStatusCode.BadRequest, host.Client.PutAsJsonAsync($"{url}/{todo.Id}", update, Json));
        }

        await AssertStatusAsync(HttpStatusCode.BadRequest, host.Client.GetAsync($"{url}?today={Today.AddDays(5):O}"));
        await AssertStatusAsync(HttpStatusCode.BadRequest, host.Client.GetAsync($"{url}/plan?start={Today:O}&end={Today.AddDays(42):O}&today={Today:O}"));
        await AssertStatusAsync(HttpStatusCode.OK, host.Client.GetAsync($"{url}/plan?start={Today:O}&end={Today.AddDays(41):O}&today={Today:O}"));

        await AssertStatusAsync(HttpStatusCode.NoContent, host.Client.PutAsJsonAsync($"{url}/{todo.Id}", new UpdateTodoRequest("Clean kitchen", Today, Today.AddDays(1), null, [seed.OtherId]), Json));
        var updated = await DetailsAsync(host.Client, url, todo.Id);
        await Assert.That(updated is { Name: "Clean kitchen", Repeat: null, NextPerson.Name: "Other" }).IsTrue();
        await Assert.That(await ListAsync(host.Client, url, seed.ActorId)).IsEmpty();

        using var stranger = host.CreateClient("stranger-auth");
        var strangerUrl = $"/api/spaces/{seed.StrangerSpaceId}/todos";
        await AssertStatusAsync(HttpStatusCode.NotFound, stranger.GetAsync($"{strangerUrl}/{todo.Id}?today={Today:O}"));
        await AssertStatusAsync(HttpStatusCode.NotFound, stranger.PutAsJsonAsync($"{strangerUrl}/{todo.Id}", new UpdateTodoRequest("Taken", Today.AddDays(1), Today, null, []), Json));
        await AssertStatusAsync(HttpStatusCode.NotFound, stranger.PostAsJsonAsync($"{strangerUrl}/{todo.Id}/completions", new CompleteTodoRequest(Today.AddDays(1), Today)));
        await AssertStatusAsync(HttpStatusCode.NotFound, stranger.DeleteAsync($"{strangerUrl}/{todo.Id}"));
        await Assert.That(await ListAsync(stranger, strangerUrl)).IsEmpty();
    }

    [Test]
    public async Task ViewersOnlyReadTodos()
    {
        var seed = await SeedAsync("Viewer");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{seed.SpaceId}/todos";

        await Assert.That(await ListAsync(host.Client, url)).IsEmpty();
        await Assert.That(await PlanAsync(host.Client, url)).IsEmpty();
        await AssertStatusAsync(HttpStatusCode.Forbidden, host.Client.PostAsJsonAsync(url, new CreateTodoRequest("Clean", Today, null, []), Json));
        await AssertStatusAsync(HttpStatusCode.Forbidden, host.Client.PostAsJsonAsync($"{url}/{Guid.NewGuid()}/completions", new CompleteTodoRequest(Today, Today)));
        await AssertStatusAsync(HttpStatusCode.Forbidden, host.Client.PostAsJsonAsync($"{url}/{Guid.NewGuid()}/skips", new SkipTodoRequest(Today, Today)));
        await AssertStatusAsync(HttpStatusCode.Forbidden, host.Client.DeleteAsync($"{url}/{Guid.NewGuid()}"));
    }

    [Test]
    public async Task TwoMembersCannotCompleteTheSameDateTwice()
    {
        var seed = await SeedAsync("Member");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        using var other = host.CreateClient("other-auth");
        var url = $"/api/spaces/{seed.SpaceId}/todos";
        var todo = await CreateAsync(host.Client, url, new CreateTodoRequest("Clean bathroom", Today, Weekly, []));

        var responses = await Task.WhenAll(new[] { host.Client, other, host.Client, other }
            .Select(client => client.PostAsJsonAsync($"{url}/{todo.Id}/completions", new CompleteTodoRequest(Today, Today))));

        await Assert.That(responses.Count(item => item.StatusCode == HttpStatusCode.OK)).IsEqualTo(1);
        await Assert.That(responses.Count(item => item.StatusCode == HttpStatusCode.Conflict)).IsEqualTo(3);
        await Assert.That((await ListAsync(host.Client, url)).Single().DueOn).IsEqualTo(Today.AddDays(7));
    }

    [Test]
    public async Task AnOutdatedEditDoesNotOpenADoneDateAgain()
    {
        var seed = await SeedAsync("Member");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{seed.SpaceId}/todos";
        var todo = await CreateAsync(host.Client, url, new CreateTodoRequest("Clean bathroom", Today, Weekly, []));
        await CompleteAsync(host.Client, $"{url}/{todo.Id}", Today);

        await AssertStatusAsync(HttpStatusCode.Conflict, host.Client.PutAsJsonAsync($"{url}/{todo.Id}", new UpdateTodoRequest("Clean kitchen", Today, Today, Weekly, []), Json));

        var unchanged = await DetailsAsync(host.Client, url, todo.Id);
        await Assert.That(unchanged.Name).IsEqualTo("Clean bathroom");
        await Assert.That(unchanged.DueOn).IsEqualTo(Today.AddDays(7));
    }

    [Test]
    public async Task ChangesThatWaitForARemovalAreRejected()
    {
        var seed = await SeedAsync("Member");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{seed.SpaceId}/todos";
        var valid = new CreateTodoRequest("Clean bathroom", Today, Weekly, []);
        var todo = await CreateAsync(host.Client, url, valid);
        var first = await CompleteAsync(host.Client, $"{url}/{todo.Id}", Today);

        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        await using var transaction = await dbContext.Database.BeginTransactionAsync();
        await dbContext.Database.ExecuteSqlAsync($"SELECT 1 FROM spaces WHERE id = {seed.SpaceId} FOR UPDATE");
        await dbContext.UserSpaces.Where(link => link.UserId == seed.ActorId && link.SpaceId == seed.SpaceId).ExecuteDeleteAsync();
        // These requests pass the endpoint's check, because the removal is not committed yet.
        Task<HttpResponseMessage>[] requests =
        [
            host.Client.PostAsJsonAsync(url, valid, Json),
            host.Client.PutAsJsonAsync($"{url}/{todo.Id}", new UpdateTodoRequest("Changed", Today.AddDays(7), Today, null, []), Json),
            host.Client.PostAsJsonAsync($"{url}/{todo.Id}/completions", new CompleteTodoRequest(Today.AddDays(7), Today)),
            host.Client.PostAsJsonAsync($"{url}/{todo.Id}/skips", new SkipTodoRequest(Today.AddDays(7), Today)),
            host.Client.DeleteAsync($"{url}/{todo.Id}/completions/{first.Id}"),
            host.Client.DeleteAsync($"{url}/{todo.Id}")
        ];
        await WaitForBlockedQueriesAsync(requests.Length);
        await transaction.CommitAsync();

        foreach (var request in requests)
        {
            await AssertStatusAsync(HttpStatusCode.NotFound, request);
        }

        using var other = host.CreateClient("other-auth");
        var unchanged = (await ListAsync(other, url)).Single();
        await Assert.That(unchanged.Name).IsEqualTo("Clean bathroom");
        await Assert.That(unchanged.DueOn).IsEqualTo(Today.AddDays(7));
    }

    [Test]
    public async Task DueTodosStartWithTheOnesOfTheUser()
    {
        var seed = await SeedAsync("Viewer");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        using var other = host.CreateClient("other-auth");
        var url = $"/api/spaces/{seed.SpaceId}/todos";
        await CreateAsync(other, url, new CreateTodoRequest("Anyone", Today.AddDays(-2), null, []));
        await CreateAsync(other, url, new CreateTodoRequest("Other", Today.AddDays(-1), Weekly, [seed.OtherId, seed.ActorId]));
        await CreateAsync(other, url, new CreateTodoRequest("Mine", Today, Weekly, [seed.ActorId]));
        await CreateAsync(other, url, new CreateTodoRequest("Tomorrow", Today.AddDays(1), null, [seed.ActorId]));

        var due = await host.Client.GetFromJsonAsync<List<DueTodoResponse>>($"{url}/due?today={Today:O}", Json);

        await Assert.That(due!.Select(item => (item.Name, item.PersonName ?? "", item.IsMine)))
            .IsEquivalentTo([("Mine", "Actor", true), ("Anyone", "", false), ("Other", "Other", false)], CollectionOrdering.Matching);
    }

    private static IEnumerable<(DateOnly Day, DateOnly DueOn, TodoStatus Status, string Person)> Summary(IEnumerable<TodoOccurrenceResponse> plan) =>
        plan.Select(item => (item.Day, item.DueOn, item.Status, item.Person?.Name ?? ""));

    private static async Task<TodoResponse> CreateAsync(HttpClient client, string url, CreateTodoRequest request)
    {
        using var response = await client.PostAsJsonAsync(url, request, Json);
        await Assert.That(response.StatusCode).IsEqualTo(HttpStatusCode.OK);
        return await DetailsAsync(client, url, await response.Content.ReadFromJsonAsync<Guid>());
    }

    private static async Task<TodoResponse> DetailsAsync(HttpClient client, string url, Guid id) =>
        (await client.GetFromJsonAsync<TodoResponse>($"{url}/{id}?today={Today:O}", Json))!;

    private static async Task<TodoCompletionResponse> CompleteAsync(HttpClient client, string todoUrl, DateOnly dueOn)
    {
        using var response = await client.PostAsJsonAsync($"{todoUrl}/completions", new CompleteTodoRequest(dueOn, Today));
        await Assert.That(response.StatusCode).IsEqualTo(HttpStatusCode.OK);
        return (await response.Content.ReadFromJsonAsync<TodoCompletionResponse>(Json))!;
    }

    private static async Task<TodoCompletionResponse> SkipAsync(HttpClient client, string todoUrl, DateOnly dueOn)
    {
        using var response = await client.PostAsJsonAsync($"{todoUrl}/skips", new SkipTodoRequest(dueOn, Today));
        await Assert.That(response.StatusCode).IsEqualTo(HttpStatusCode.OK);
        return (await response.Content.ReadFromJsonAsync<TodoCompletionResponse>(Json))!;
    }

    private static async Task<List<TodoResponse>> ListAsync(HttpClient client, string url, Guid? personId = null) =>
        (await client.GetFromJsonAsync<List<TodoResponse>>($"{url}?today={Today:O}{PersonFilter(personId)}", Json))!;

    private static string PersonFilter(Guid? personId) => personId is null ? "" : $"&personId={personId}";

    // From today for two weeks.
    private static async Task<List<TodoOccurrenceResponse>> PlanAsync(HttpClient client, string url, Guid? personId = null) =>
        (await client.GetFromJsonAsync<List<TodoOccurrenceResponse>>(
            $"{url}/plan?start={Today:O}&end={Today.AddDays(13):O}&today={Today:O}{PersonFilter(personId)}", Json))!;

    private static async Task WaitForBlockedQueriesAsync(int count)
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(20));
        while (await dbContext.Database
            .SqlQuery<int>($"SELECT count(*)::int AS \"Value\" FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")
            .SingleAsync(timeout.Token) < count)
        {
            await Task.Delay(50, timeout.Token);
        }
    }

    private static async Task AssertStatusAsync(HttpStatusCode expected, Task<HttpResponseMessage> request)
    {
        using var response = await request;
        await Assert.That(response.StatusCode).IsEqualTo(expected);
    }

    private static async Task<Seed> SeedAsync(string actorRole)
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var admin = await dbContext.Roles.SingleAsync(item => item.Name == "Admin");
        var role = await dbContext.Roles.SingleAsync(item => item.Name == actorRole);
        var shared = Space.Create("Shared");
        var elsewhere = Space.Create("Elsewhere");
        var actor = CreateUser("Actor", shared, role);
        var other = CreateUser("Other", shared, admin);
        var stranger = CreateUser("Stranger", elsewhere, admin);
        dbContext.AddRange(actor, other, stranger);
        await dbContext.SaveChangesAsync();
        return new Seed(shared.Id, actor.Id, other.Id, stranger.Id, elsewhere.Id);
    }

    private static User CreateUser(string name, Space space, Role role)
    {
        var authId = $"{name.ToLowerInvariant()}-auth";
        var user = User.Init(authId, name, $"{authId}@example.test");
        user.CompleteOnboarding(name, AnalyticsConsent.Declined, DateTime.UtcNow);
        user.UserSpaces.Add(UserSpace.Create(user, space, role));
        return user;
    }

    private sealed record Seed(Guid SpaceId, Guid ActorId, Guid OtherId, Guid StrangerId, Guid StrangerSpaceId);
}
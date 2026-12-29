using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using Kijk.Application.Costs.Create;
using Kijk.Application.Costs.Shared;
using Kijk.Application.Costs.Update;
using Kijk.Domain.Entities;
using Kijk.Domain.ValueObjects;
using Kijk.IntegrationTests.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;

namespace Kijk.IntegrationTests.Http;

[NotInParallel]
public class CostHttpTests
{
    private static readonly DateOnly January = new(2026, 1, 1);
    private static readonly DateOnly February = new(2026, 2, 1);
    private static readonly DateOnly March = new(2026, 3, 1);

    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task ACostContainsTheConsumptionOfItsMonths()
    {
        var (space, resource) = await SeedAsync("Admin");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{space.Id}/costs";

        // The day does not matter, only whole months are stored.
        var cost = await CreateAsync(host.Client, url, new CreateCostRequest(resource.Id, new DateOnly(2026, 1, 15), new DateOnly(2026, 2, 28), 63.5m, " Bill "));

        await Assert.That(cost is { Amount: 63.5m, Note: "Bill", Consumption: 30m, Resource.Unit: "kWh" }).IsTrue();
        await Assert.That((cost.FirstMonth, cost.LastMonth)).IsEqualTo((January, February));
        await Assert.That((await host.Client.GetFromJsonAsync<List<CostResponse>>(url))!.Single()).IsEqualTo(cost);

        using var updated = await host.Client.PutAsJsonAsync($"{url}/{cost.Id}", new UpdateCostRequest(February, February, 40m, null));
        await Assert.That((await updated.Content.ReadFromJsonAsync<CostResponse>())! is { Amount: 40m, Note: null, Consumption: 20m }).IsTrue();

        // A resource with costs stays, because deleting it would lose them.
        await AssertStatusAsync(HttpStatusCode.Conflict, host.Client.DeleteAsync($"/api/spaces/{space.Id}/resources/{resource.Id}"));
        await AssertStatusAsync(HttpStatusCode.NoContent, host.Client.DeleteAsync($"{url}/{cost.Id}"));
        await AssertStatusAsync(HttpStatusCode.NotFound, host.Client.DeleteAsync($"{url}/{cost.Id}"));
    }

    [Test]
    [Arguments(1, 3, 70)]
    [Arguments(2, 3, 60)]
    [Arguments(3, 4, null)]
    public async Task TheConsumptionIsOnlyKnownWhenEntriesCoverThePeriod(int firstMonth, int lastMonth, int? expected)
    {
        var (space, resource) = await SeedAsync("Admin");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");

        var cost = await CreateAsync(host.Client, $"/api/spaces/{space.Id}/costs",
            new CreateCostRequest(resource.Id, new DateOnly(2026, firstMonth, 1), new DateOnly(2026, lastMonth, 1), 60m, null));

        await Assert.That(cost.Consumption).IsEqualTo((decimal?)expected);
    }

    [Test]
    public async Task ABillThatStartsBeforeTheFirstEntryHasNoConsumption()
    {
        var (space, resource) = await SeedAsync("Admin");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");

        var cost = await CreateAsync(host.Client, $"/api/spaces/{space.Id}/costs",
            new CreateCostRequest(resource.Id, new DateOnly(2025, 12, 1), March, 60m, null));

        await Assert.That(cost.Consumption).IsNull();
    }

    [Test]
    public async Task PeriodsOfAResourceNeverOverlap()
    {
        var (space, resource) = await SeedAsync("Admin");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{space.Id}/costs";
        await CreateAsync(host.Client, url, new CreateCostRequest(resource.Id, January, February, 60m, null));

        await AssertStatusAsync(HttpStatusCode.Conflict, host.Client.PostAsJsonAsync(url, new CreateCostRequest(resource.Id, February, March, 60m, null)));
        var march = await CreateAsync(host.Client, url, new CreateCostRequest(resource.Id, March, March, 30m, null));
        await AssertStatusAsync(HttpStatusCode.Conflict, host.Client.PutAsJsonAsync($"{url}/{march.Id}", new UpdateCostRequest(February, March, 30m, null)));
        await AssertStatusAsync(HttpStatusCode.OK, host.Client.PutAsJsonAsync($"{url}/{march.Id}", new UpdateCostRequest(March, March, 31m, null)));
    }

    [Test]
    public async Task ConcurrentRequestsSaveABillOnce()
    {
        var (space, resource) = await SeedAsync("Admin");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{space.Id}/costs";

        var responses = await Task.WhenAll(Enumerable.Range(0, 5)
            .Select(_ => host.Client.PostAsJsonAsync(url, new CreateCostRequest(resource.Id, January, January, 60m, null))));

        await Assert.That(responses.Count(item => item.StatusCode == HttpStatusCode.OK)).IsEqualTo(1);
        await Assert.That(responses.Count(item => item.StatusCode == HttpStatusCode.Conflict)).IsEqualTo(4);
    }

    [Test]
    [Arguments(0, "2026-01-01", "2026-01-01")]
    [Arguments(1.234, "2026-01-01", "2026-01-01")]
    [Arguments(10, "2026-02-01", "2026-01-01")]
    [Arguments(10, "1999-12-01", "2026-01-01")]
    [Arguments(10, "2026-01-01", "9999-12-01")]
    public async Task InvalidCostsAreRejected(double amount, string firstMonth, string lastMonth)
    {
        var (space, resource) = await SeedAsync("Admin");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{space.Id}/costs";
        var first = DateOnly.ParseExact(firstMonth, "yyyy-MM-dd", CultureInfo.InvariantCulture);
        var last = DateOnly.ParseExact(lastMonth, "yyyy-MM-dd", CultureInfo.InvariantCulture);
        var saved = await CreateAsync(host.Client, url, new CreateCostRequest(resource.Id, January, January, 60m, null));

        await AssertStatusAsync(HttpStatusCode.BadRequest, host.Client.PostAsJsonAsync(url, new CreateCostRequest(resource.Id, first, last, (decimal)amount, null)));
        await AssertStatusAsync(HttpStatusCode.BadRequest, host.Client.PutAsJsonAsync($"{url}/{saved.Id}", new UpdateCostRequest(first, last, (decimal)amount, null)));
    }

    [Test]
    public async Task CostsStayInTheirSpaceAndViewersOnlyReadThem()
    {
        var (space, resource) = await SeedAsync("Viewer");
        var (otherSpace, otherResource) = await SeedAsync("Admin", "other-auth");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        using var other = host.CreateClient("other-auth");
        var url = $"/api/spaces/{space.Id}/costs";
        var otherUrl = $"/api/spaces/{otherSpace.Id}/costs";
        var otherCost = await CreateAsync(other, otherUrl, new CreateCostRequest(otherResource.Id, January, January, 60m, null));

        await Assert.That((await host.Client.GetFromJsonAsync<List<CostResponse>>(url))!).IsEmpty();
        await AssertStatusAsync(HttpStatusCode.Forbidden, host.Client.PostAsJsonAsync(url, new CreateCostRequest(resource.Id, January, January, 60m, null)));
        await AssertStatusAsync(HttpStatusCode.Forbidden, host.Client.PutAsJsonAsync($"{url}/{otherCost.Id}", new UpdateCostRequest(January, January, 1m, null)));
        await AssertStatusAsync(HttpStatusCode.Forbidden, host.Client.DeleteAsync($"{url}/{otherCost.Id}"));
        await AssertStatusAsync(HttpStatusCode.NotFound, other.PostAsJsonAsync(otherUrl, new CreateCostRequest(resource.Id, January, January, 60m, null)));
    }

    private static async Task<CostResponse> CreateAsync(HttpClient client, string url, CreateCostRequest request)
    {
        using var response = await client.PostAsJsonAsync(url, request);
        await Assert.That(response.StatusCode).IsEqualTo(HttpStatusCode.OK);
        return (await response.Content.ReadFromJsonAsync<CostResponse>())!;
    }

    private static async Task AssertStatusAsync(HttpStatusCode expected, Task<HttpResponseMessage> request)
    {
        using var response = await request;
        await Assert.That(response.StatusCode).IsEqualTo(expected);
    }

    private static async Task<(Space Space, Resource Resource)> SeedAsync(string roleName, string authId = "actor-auth")
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var space = Space.Create("Space");
        var user = User.Init(authId, "Actor", $"{authId}@example.test");
        user.CompleteOnboarding("Actor", AnalyticsConsent.Declined, DateTime.UtcNow);
        user.UserSpaces.Add(UserSpace.Create(user, space, await dbContext.Roles.SingleAsync(item => item.Name == roleName)));
        var unit = await dbContext.Units.SingleAsync(item => item.Symbol == "kWh");
        var resource = new Resource { Name = "Heat pump", Unit = unit, Color = "#334455", Icon = "zap", CreatorType = CreatorType.User, Space = space };
        var meter = Meter.Create(space, resource);
        dbContext.AddRange(user, resource, meter);
        // The last day of a month still belongs to it.
        foreach (var (month, amount) in new[] { (1, 10m), (2, 20m), (3, 40m) })
        {
            var date = new DateTime(2026, month, DateTime.DaysInMonth(2026, month), 0, 0, 0, DateTimeKind.Utc);
            dbContext.Add(Consumption.Create("Entry", meter, date, new ConsumptionReading(amount, ConsumptionValueType.Relative, amount)));
        }

        await dbContext.SaveChangesAsync();
        return (space, resource);
    }
}
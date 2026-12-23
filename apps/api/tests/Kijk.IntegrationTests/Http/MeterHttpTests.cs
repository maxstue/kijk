using System.Net;
using System.Net.Http.Json;
using Kijk.Application.Meters.Create;
using Kijk.Application.Meters.Shared;
using Kijk.Application.Meters.Update;
using Kijk.Domain.Entities;
using Kijk.IntegrationTests.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;

namespace Kijk.IntegrationTests.Http;

[NotInParallel]
public class MeterHttpTests
{
    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task AdministratorsManageMetersOfTheirSpace()
    {
        var (space, resource) = await SeedAsync("Admin");
        var (otherSpace, otherResource) = await SeedAsync("Admin", "other-auth");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{space.Id}/meters";

        using var created = await host.Client.PostAsJsonAsync(url, new CreateMeterRequest(resource.Id, " Cold ", "Bathroom"));
        await Assert.That(created.StatusCode).IsEqualTo(HttpStatusCode.OK);
        var meter = (await created.Content.ReadFromJsonAsync<MeterResponse>())!;
        await Assert.That(meter).IsEqualTo(new MeterResponse(meter.Id, resource.Id, "Cold", "Bathroom", false));

        await AssertStatusAsync(HttpStatusCode.OK, host.Client.PostAsJsonAsync(url, new CreateMeterRequest(resource.Id, "Cold", "Kitchen")));
        await AssertStatusAsync(HttpStatusCode.Conflict, host.Client.PostAsJsonAsync(url, new CreateMeterRequest(resource.Id, "cold", "bathroom")));
        await AssertStatusAsync(HttpStatusCode.Conflict, host.Client.PutAsJsonAsync($"{url}/{meter.Id}", new UpdateMeterRequest("Cold", "Kitchen", false)));
        await AssertStatusAsync(HttpStatusCode.BadRequest, host.Client.PostAsJsonAsync(url, new CreateMeterRequest(resource.Id, " ", null)));
        await AssertStatusAsync(HttpStatusCode.NotFound, host.Client.PostAsJsonAsync(url, new CreateMeterRequest(otherResource.Id, "Cold", null)));
        await AssertStatusAsync(HttpStatusCode.OK, host.Client.PutAsJsonAsync($"{url}/{meter.Id}", new UpdateMeterRequest("Cold", "Bathroom", true)));

        var meters = await host.Client.GetFromJsonAsync<List<MeterResponse>>(url);
        await Assert.That(meters!.Select(item => (item.Room, item.IsArchived))).IsEquivalentTo(new (string?, bool)[] { ("Bathroom", true), ("Kitchen", false) });

        using var other = host.CreateClient("other-auth");
        await AssertStatusAsync(HttpStatusCode.NotFound, other.PutAsJsonAsync($"/api/spaces/{otherSpace.Id}/meters/{meter.Id}", new UpdateMeterRequest("Taken", null, false)));

        // Meters without entries do not keep a resource from being deleted.
        await AssertStatusAsync(HttpStatusCode.NoContent, host.Client.DeleteAsync($"/api/spaces/{space.Id}/resources/{resource.Id}"));
        await Assert.That((await host.Client.GetFromJsonAsync<List<MeterResponse>>(url))!).IsEmpty();
    }

    [Test]
    public async Task ViewersOnlyReadMeters()
    {
        var (space, resource) = await SeedAsync("Viewer");
        await using var host = await SpaceApiHost.StartAsync("actor-auth");
        var url = $"/api/spaces/{space.Id}/meters";

        await AssertStatusAsync(HttpStatusCode.OK, host.Client.GetAsync(url));
        await AssertStatusAsync(HttpStatusCode.Forbidden, host.Client.PostAsJsonAsync(url, new CreateMeterRequest(resource.Id, "Cold", null)));
        await AssertStatusAsync(HttpStatusCode.Forbidden, host.Client.PutAsJsonAsync($"{url}/{Guid.NewGuid()}", new UpdateMeterRequest("Cold", null, false)));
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
        var unit = await dbContext.Units.SingleAsync(item => item.Id == new Guid("11111111-1111-4111-8111-111111111111"));
        var resource = new Resource { Name = "Water", Unit = unit, Color = "#334455", Icon = "droplet", CreatorType = CreatorType.User, Space = space };
        dbContext.AddRange(user, resource);
        await dbContext.SaveChangesAsync();
        return (space, resource);
    }
}
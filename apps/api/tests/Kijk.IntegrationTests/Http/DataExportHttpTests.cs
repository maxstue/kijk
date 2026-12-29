using System.IO.Compression;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Kijk.Application.Shared.Security;
using Kijk.Application.Users.Export;
using Kijk.Domain.Catalogs;
using Kijk.Domain.Entities;
using Kijk.Domain.ValueObjects;
using Kijk.Infrastructure.Users.Export;
using Kijk.IntegrationTests.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Wolverine.Tracking;

namespace Kijk.IntegrationTests.Http;

// "Export all my data" runs as a durable job and contains exactly what the user may see.
[NotInParallel]
public class DataExportHttpTests
{
    private const string BookingKey = "secret-booking-key";
    private const string CounterpartyKey = "secret-counterparty-key";
    private static readonly Guid GroceriesId = SystemCategories.All.Single(category => category.Name == "Groceries").Id;
    private static readonly DateTime October = new(2026, 10, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private static readonly string?[] ExpectedCounterparties = ["=Shared shop", "Viewer shop"];

    private static readonly string[] ExpectedFiles =
    [
        "README.txt", "data.json", "account.csv", "spaces.csv", "units.csv", "resources.csv", "meters.csv", "consumptions.csv", "costs.csv", "limits.csv",
        "todos.csv", "todo-history.csv", "categories.csv", "budgets.csv", "accounts.csv", "transactions.csv", "category-rules.csv", "imports.csv"
    ];

    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task TheExportContainsOwnAndSharedDataButNoPrivateDataOfOtherMembers()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Viewer.AuthId, jobsEnabled: true);

        // The exporting user is only a viewer in the shared space.
        var export = await ExportAsync(host, host.Client);
        var files = await DownloadAsync(host.Client, export.Id);

        await Assert.That(files.Keys).IsEquivalentTo(ExpectedFiles);
        var archive = JsonSerializer.Deserialize<ExportArchive>(files["data.json"], JsonOptions)!;
        await Assert.That(archive.Account.Email).IsEqualTo("viewer@example.test");
        await Assert.That(archive.Account.AnalyticsConsent).IsEqualTo(AnalyticsConsent.Declined);
        await Assert.That(archive.Account.OnboardingCompletedAt).IsNotNull();
        await Assert.That(archive.Spaces.Select(item => (item.Space.Name, item.Space.Role, item.Space.IsPersonal)))
            .IsEquivalentTo([(seed.PersonalSpaceName, "Admin", true), ("Shared", "Viewer", false)]);

        var shared = archive.Spaces.Single(item => !item.Space.IsPersonal);
        // Every space has a shared cash account.
        await Assert.That(shared.Accounts.Where(item => item.Kind == AccountKind.Bank).Select(item => (item.Name, item.Visibility)))
            .IsEquivalentTo([("Joint", Visibility.Shared), ("Viewer account", Visibility.Private)]);
        await Assert.That(shared.Transactions.Select(item => item.Counterparty)).IsEquivalentTo(ExpectedCounterparties);
        await Assert.That(shared.Budgets.Select(item => (item.Amount, item.Visibility)))
            .IsEquivalentTo([(300m, Visibility.Shared), (111m, Visibility.Private)]);
        await Assert.That(shared.CategoryRules.Select(item => item.Label)).IsEquivalentTo(["Shared rule", "Viewer rule"]);
        await Assert.That(shared.Imports.Select(item => item.FileName)).IsEquivalentTo(["joint.csv"]);
        await Assert.That(shared.Resources.Select(item => item.Name)).Contains("Gas");
        await Assert.That(shared.Units).Count().IsGreaterThanOrEqualTo(1);
        await Assert.That(shared.Consumptions.Single().ResourceName).IsEqualTo("Gas");
        await Assert.That(shared.Consumptions.Single() is { MeterName: "Boiler", MeterRoom: "Basement" }).IsTrue();
        await Assert.That(shared.Meters.Single() is { ResourceName: "Gas", Name: "Boiler", IsArchived: false }).IsTrue();
        await Assert.That(shared.Costs.Single() is { ResourceName: "Gas", Amount: 80m, Note: "Bill" }).IsTrue();
        await Assert.That(files["costs.csv"]).Contains("Gas,2026-09-01,2026-10-31,80.00,Bill");
        await Assert.That(shared.Limits.Single().Threshold).IsEqualTo(50m);
        await Assert.That(shared.Todos.Single() is { Name: "Clean bathroom", RepeatInterval: 2, RepeatUnit: TodoRepeatUnit.Week, AssignedToMe: true, IsMyTurn: true }).IsTrue();
        await Assert.That(shared.TodoCompletions.Single() is { TodoName: "Clean bathroom", IsSkipped: false, CompletedByMe: false }).IsTrue();
        await Assert.That(shared.Categories.Select(item => item.Name)).Contains("Hobby");

        // Neither the other member's private data nor their identity or the pseudonymous keys appear in any file.
        foreach (var content in files.Values)
        {
            await Assert.That(content).DoesNotContain("Owner ");
            await Assert.That(content).DoesNotContain("owner");
            await Assert.That(content).DoesNotContain("222.22");
            await Assert.That(content).DoesNotContain(BookingKey);
            await Assert.That(content).DoesNotContain(CounterpartyKey);
        }

        // Spreadsheet apps recognize the encoding and never run exported text as a formula.
        await Assert.That(files["transactions.csv"][0]).IsEqualTo('\uFEFF');
        await Assert.That(files["transactions.csv"]).Contains("'=Shared shop");
    }

    [Test]
    public async Task TheStoredArchiveIsEncryptedAndOnlyItsUserCanReadIt()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Viewer.AuthId, jobsEnabled: true);
        var export = await ExportAsync(host, host.Client);

        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var stored = await dbContext.DataExports.SingleAsync();
        await Assert.That(stored.UserId).IsEqualTo(seed.Viewer.Id);
        // A plain ZIP starts with "PK" and names its files in clear text.
        await Assert.That(Encoding.Latin1.GetString(stored.Content!)).DoesNotContain("data.json");

        using var other = host.CreateClient(seed.Owner.AuthId);
        using var download = await other.GetAsync($"/api/users/me/export/{export.Id}/download");
        await Assert.That(download.StatusCode).IsEqualTo(HttpStatusCode.NotFound);
        await Assert.That(await LatestAsync(other)).IsNull();
    }

    [Test]
    public async Task SimultaneousRequestsShareOneExport()
    {
        var seed = await SeedAsync();
        using var protector = new BlockingProtector();
        await using var host = await SpaceApiHost.StartAsync(
            seed.Viewer.AuthId,
            jobsEnabled: true,
            services => services.Replace(ServiceDescriptor.Singleton<IFileProtector>(protector)));

        var ids = new HashSet<Guid>();
        await host.Host.TrackActivity().Timeout(TimeSpan.FromSeconds(30)).ExecuteAndWaitAsync(async Task (_) =>
        {
            try
            {
                var exports = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => RequestAsync(host.Client)));
                ids.UnionWith(exports.Select(item => item.Id));
                // Asking again while the job runs returns the same export, too.
                ids.Add((await RequestAsync(host.Client)).Id);
            }
            finally
            {
                protector.Release();
            }
        });

        await Assert.That(ids).Count().IsEqualTo(1);
        await Assert.That(protector.Calls).IsEqualTo(1);
        await Assert.That((await LatestAsync(host.Client))!.Status).IsEqualTo(DataExportStatus.Ready);
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        await Assert.That(await dbContext.DataExports.CountAsync()).IsEqualTo(1);
    }

    [Test]
    public async Task ANewExportReplacesTheFinishedOne()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Viewer.AuthId, jobsEnabled: true);

        var first = await ExportAsync(host, host.Client);
        var second = await ExportAsync(host, host.Client);

        await Assert.That(second.Id).IsNotEqualTo(first.Id);
        using var replaced = await host.Client.GetAsync($"/api/users/me/export/{first.Id}/download");
        await Assert.That(replaced.StatusCode).IsEqualTo(HttpStatusCode.NotFound);
        await Assert.That(await DownloadAsync(host.Client, second.Id)).Count().IsEqualTo(ExpectedFiles.Length);
    }

    [Test]
    public async Task AnInterruptedJobFinishesWhenItRunsAgainAndAFinishedOneStaysUnchanged()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Viewer.AuthId);
        var interrupted = DataExport.Create(seed.Viewer.Id, DateTime.UtcNow);
        interrupted.Start();
        await using (var dbContext = PostgreSqlTestDatabase.CreateDbContext())
        {
            dbContext.Add(interrupted);
            await dbContext.SaveChangesAsync();
        }

        await ProcessAsync(host, interrupted.Id);
        var finished = await ReadAsync(interrupted.Id);
        await ProcessAsync(host, interrupted.Id);
        var repeated = await ReadAsync(interrupted.Id);

        await Assert.That(finished.Status).IsEqualTo(DataExportStatus.Ready);
        await Assert.That(repeated.Content!.SequenceEqual(finished.Content!)).IsTrue();
        await Assert.That(repeated.CompletedAt).IsEqualTo(finished.CompletedAt);
    }

    [Test]
    public async Task AFailedExportCanBeRequestedAgain()
    {
        var seed = await SeedAsync();
        using var protector = new BlockingProtector { Fails = true };
        protector.Release();
        await using var host = await SpaceApiHost.StartAsync(
            seed.Viewer.AuthId,
            jobsEnabled: true,
            services => services.Replace(ServiceDescriptor.Singleton<IFileProtector>(protector)));

        var failed = await ExportAsync(host, host.Client, DataExportStatus.Failed);
        using var download = await host.Client.GetAsync($"/api/users/me/export/{failed.Id}/download");
        protector.Fails = false;
        var retried = await ExportAsync(host, host.Client);

        await Assert.That(download.StatusCode).IsEqualTo(HttpStatusCode.NotFound);
        await Assert.That(retried.Id).IsNotEqualTo(failed.Id);
    }

    [Test]
    public async Task AnExportWhoseStartCannotBeSavedFailsInsteadOfBlockingTheUser()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Viewer.AuthId);
        var export = DataExport.Create(seed.Viewer.Id, DateTime.UtcNow);
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        dbContext.Add(export);
        await dbContext.SaveChangesAsync();
        await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE data_exports ADD CONSTRAINT test_never_running CHECK (status <> 1)");

        try
        {
            await ProcessAsync(host, export.Id);
        }
        finally
        {
            await dbContext.Database.ExecuteSqlRawAsync("ALTER TABLE data_exports DROP CONSTRAINT test_never_running");
        }

        await Assert.That((await ReadAsync(export.Id)).Status).IsEqualTo(DataExportStatus.Failed);
    }

    [Test]
    public async Task LeavingASpaceDeletesTheExportWithItsData()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Viewer.AuthId, jobsEnabled: true);
        var export = await ExportAsync(host, host.Client);
        using var other = host.CreateClient(seed.Owner.AuthId);
        var kept = await ExportAsync(host, other);
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var spaceId = await dbContext.Spaces.Where(item => item.Name == "Shared").Select(item => item.Id).SingleAsync();

        using var leave = await host.Client.PostAsync($"/api/spaces/{spaceId}/leave", null);
        using var download = await host.Client.GetAsync($"/api/users/me/export/{export.Id}/download");

        await Assert.That(leave.StatusCode).IsEqualTo(HttpStatusCode.NoContent);
        await Assert.That(download.StatusCode).IsEqualTo(HttpStatusCode.NotFound);
        await Assert.That(await LatestAsync(host.Client)).IsNull();
        await Assert.That((await LatestAsync(other))!.Id).IsEqualTo(kept.Id);
    }

    [Test]
    public async Task ExpiredExportsCannotBeDownloadedAndTheCleanupDeletesThem()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Viewer.AuthId, jobsEnabled: true);
        var expired = await ExportAsync(host, host.Client);
        using var other = host.CreateClient(seed.Owner.AuthId);
        var valid = await ExportAsync(host, other);
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        await dbContext.DataExports.Where(item => item.Id == expired.Id)
            .ExecuteUpdateAsync(setters => setters.SetProperty(item => item.ExpiresAt, DateTime.UtcNow.AddMinutes(-1)));

        using var download = await host.Client.GetAsync($"/api/users/me/export/{expired.Id}/download");
        await Assert.That(download.StatusCode).IsEqualTo(HttpStatusCode.NotFound);
        await Assert.That(await LatestAsync(host.Client)).IsNull();

        await CleanupAsync(host);
        await Assert.That(await dbContext.DataExports.Select(item => item.Id).SingleAsync()).IsEqualTo(valid.Id);
    }

    [Test]
    public async Task TheCleanupFailsLostExportsButNotRecentOnes()
    {
        var seed = await SeedAsync();
        await using var host = await SpaceApiHost.StartAsync(seed.Viewer.AuthId, jobsEnabled: true);
        var lost = DataExport.Create(seed.Viewer.Id, DateTime.UtcNow.AddHours(-2));
        var recent = DataExport.Create(seed.Owner.Id, DateTime.UtcNow);
        await using (var dbContext = PostgreSqlTestDatabase.CreateDbContext())
        {
            dbContext.AddRange(lost, recent);
            await dbContext.SaveChangesAsync();
        }

        await CleanupAsync(host);

        await Assert.That((await ReadAsync(lost.Id)).Status).IsEqualTo(DataExportStatus.Failed);
        await Assert.That((await ReadAsync(recent.Id)).Status).IsEqualTo(DataExportStatus.Pending);
    }

    [Test]
    public async Task DeletingTheUserDeletesTheirExport()
    {
        var user = CreateUser("solo");
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        dbContext.Add(user);
        await dbContext.SaveChangesAsync();
        dbContext.Add(DataExport.Create(user.Id, DateTime.UtcNow));
        await dbContext.SaveChangesAsync();

        // The account eraser deletes the user row the same way.
        await dbContext.Users.Where(item => item.Id == user.Id).ExecuteDeleteAsync();

        await Assert.That(await dbContext.DataExports.AnyAsync()).IsFalse();
    }

    private static async Task<DataExportResponse> RequestAsync(HttpClient client)
    {
        using var response = await client.PostAsync("/api/users/me/export", null);
        await Assert.That(response.StatusCode).IsEqualTo(HttpStatusCode.Accepted);
        return (await response.Content.ReadFromJsonAsync<DataExportResponse>(JsonOptions))!;
    }

    private static async Task<DataExportResponse?> LatestAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<LatestDataExportResponse>("/api/users/me/export", JsonOptions))!.Export;

    private static async Task<DataExportResponse> ExportAsync(
        SpaceApiHost host,
        HttpClient client,
        DataExportStatus expected = DataExportStatus.Ready)
    {
        await host.Host.TrackActivity().Timeout(TimeSpan.FromSeconds(30)).ExecuteAndWaitAsync(async Task (_) => await RequestAsync(client));
        var export = await LatestAsync(client);
        await Assert.That(export!.Status).IsEqualTo(expected);
        return export;
    }

    private static async Task<Dictionary<string, string>> DownloadAsync(HttpClient client, Guid exportId)
    {
        using var response = await client.GetAsync($"/api/users/me/export/{exportId}/download");
        await Assert.That(response.StatusCode).IsEqualTo(HttpStatusCode.OK);
        await Assert.That(response.Content.Headers.ContentType!.MediaType).IsEqualTo("application/zip");
        await Assert.That(response.Content.Headers.ContentDisposition!.FileName).StartsWith("kijk-export-");
        using var zip = new ZipArchive(await response.Content.ReadAsStreamAsync(), ZipArchiveMode.Read);
        var files = new Dictionary<string, string>();
        foreach (var entry in zip.Entries)
        {
            await using var stream = await entry.OpenAsync();
            using var buffer = new MemoryStream();
            await stream.CopyToAsync(buffer);
            // Unlike a StreamReader, this keeps the byte order mark.
            files.Add(entry.FullName, Encoding.UTF8.GetString(buffer.ToArray()));
        }

        return files;
    }

    private static async Task ProcessAsync(SpaceApiHost host, Guid exportId)
    {
        await using var scope = host.Host.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<ExportProcessor>().ProcessAsync(exportId, CancellationToken.None);
    }

    private static async Task CleanupAsync(SpaceApiHost host) =>
        await host.Host.TrackActivity().Timeout(TimeSpan.FromSeconds(15)).ExecuteAndWaitAsync(context => context.PublishAsync(new CleanupDataExports()));

    private static async Task<DataExport> ReadAsync(Guid exportId)
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        return await dbContext.DataExports.AsNoTracking().SingleAsync(item => item.Id == exportId);
    }

    private static async Task<Seed> SeedAsync()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var admin = await dbContext.Roles.SingleAsync(item => item.Name == "Admin");
        var viewerRole = await dbContext.Roles.SingleAsync(item => item.Name == "Viewer");
        var groceries = await dbContext.Categories.SingleAsync(item => item.Id == GroceriesId);
        var unit = await dbContext.Units.OrderBy(item => item.Name).FirstAsync();
        var viewer = CreateUser("viewer");
        var owner = CreateUser("owner");
        var personal = Space.CreatePersonal();
        var ownerPersonal = Space.CreatePersonal();
        var shared = Space.Create("Shared");
        viewer.UserSpaces.Add(UserSpace.Create(viewer, personal, admin));
        viewer.UserSpaces.Add(UserSpace.Create(viewer, shared, viewerRole));
        owner.UserSpaces.Add(UserSpace.Create(owner, ownerPersonal, admin));
        owner.UserSpaces.Add(UserSpace.Create(owner, shared, admin));
        dbContext.AddRange(viewer, owner);
        // Private data only knows its owner's id, so the users must exist first.
        await dbContext.SaveChangesAsync();

        var joint = Account.Create("Joint", "1234", shared);
        var viewerAccount = Account.Create("Viewer account", null, shared);
        viewerAccount.SetOwner(viewer.Id);
        var ownerAccount = Account.Create("Owner account", null, shared);
        ownerAccount.SetOwner(owner.Id);
        // Only a member of the space sees this one.
        var ownerElsewhere = Account.Create("Owner elsewhere", null, ownerPersonal);
        var jointImport = ImportJob.Create("joint.csv", joint, owner, shared);
        var ownerImport = ImportJob.Create("Owner import.csv", ownerAccount, owner, shared);
        var gas = new Resource { Name = "Gas", Unit = unit, Color = "#334455", Icon = "flame", CreatorType = CreatorType.User, Space = shared };

        var todo = Todo.Create(shared.Id, new TodoSettings("Clean bathroom", new DateOnly(2026, 10, 1), 2, TodoRepeatUnit.Week, [owner.Id, viewer.Id]));
        dbContext.AddRange(
            todo, joint, viewerAccount, ownerAccount, ownerElsewhere, jointImport, ownerImport, gas,
            Transaction.CreateImported(Booking("=Shared shop", -10m), new TransactionKeys(BookingKey, CounterpartyKey, 1, false), joint, jointImport, owner, shared),
            Transaction.Create(Booking("Viewer shop", -11m), viewerAccount, viewer, shared),
            Transaction.Create(Booking("Owner shop", -222.22m), ownerAccount, owner, shared),
            Transaction.Create(Booking("Owner elsewhere", -222.22m), ownerElsewhere, owner, ownerPersonal),
            Budget.Create(300m, new MonthYear(October), true, groceries, owner, shared),
            Budget.Create(111m, new MonthYear(October), true, groceries, viewer, shared, Visibility.Private),
            Budget.Create(222.22m, new MonthYear(October), true, groceries, owner, shared, Visibility.Private),
            Category.Create("Hobby", "palette", "#123456", CategoryKind.Expense, shared),
            CategoryRule.CreateFromCorrection(CategoryRuleScope.Counterparty, CounterpartyKey, "Shared rule", groceries, shared.Id),
            CategoryRule.CreateFromCorrection(CategoryRuleScope.Merchant, "viewer", "Viewer rule", groceries, shared.Id, viewer.Id),
            CategoryRule.CreateFromCorrection(CategoryRuleScope.Merchant, "private", "Owner rule", groceries, shared.Id, owner.Id),
            Consumption.Create("October", Meter.Create(shared, gas, "Boiler", "Basement"), October, new ConsumptionReading(5m, ConsumptionValueType.Relative, 5m)),
            ResourceCost.Create(shared, gas, new DateOnly(2026, 9, 1), new DateOnly(2026, 10, 1), 80m, "Bill"),
            Limit.Create(new LimitSettings("Gas limit", null, 50m, Period.Month, true), gas, owner, shared));
        await dbContext.SaveChangesAsync();
        dbContext.Add(todo.Complete(owner.Id, new DateOnly(2026, 10, 1)));
        await dbContext.SaveChangesAsync();
        return new Seed(viewer, owner, personal.Name);
    }

    private static TransactionDetails Booking(string counterparty, decimal amount) =>
        new(October, amount, counterparty, null, TransactionStatus.Booked, false);

    private static User CreateUser(string name)
    {
        var user = User.Init($"{name}-auth", name, $"{name}@example.test");
        user.CompleteOnboarding(name, AnalyticsConsent.Declined, DateTime.UtcNow);
        return user;
    }

    private sealed record Seed(User Viewer, User Owner, string PersonalSpaceName);

    // Keeps the job open until the test released it, or lets it fail.
    private sealed class BlockingProtector : IFileProtector, IDisposable
    {
        private readonly ManualResetEventSlim _released = new();
        private int _calls;

        internal int Calls => _calls;

        internal bool Fails { get; set; }

        internal void Release() => _released.Set();

        public byte[] Protect(string purpose, byte[] content)
        {
            Interlocked.Increment(ref _calls);
            _released.Wait(TimeSpan.FromSeconds(20));
            return Fails ? throw new CryptographicException("Simulated failure") : content;
        }

        public byte[] Unprotect(string purpose, byte[] content) => content;

        public void Dispose() => _released.Dispose();
    }
}
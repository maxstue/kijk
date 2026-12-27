using Kijk.Application.Consumptions.List;
using Kijk.Application.Consumptions.RecordReadings;
using Kijk.Application.Consumptions.References;
using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Consumptions.Update;
using Kijk.Domain.Entities;
using Kijk.Infrastructure.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kijk.IntegrationTests.Persistence;

// The readings of several meters in one request.
public partial class ConsumptionWorkflowTests
{
    [Test]
    public async Task ReadingsOfSeveralMetersAreRecordedTogether()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var warm = Meter.Create(fixture.Space, fixture.Resource, "Warm", "Bathroom");
        var cold = Meter.Create(fixture.Space, fixture.Resource, "Cold", "Bathroom");
        var limit = Limit.Create(new LimitSettings("Total", null, 150m, Period.Month, true), fixture.Resource, fixture.User, fixture.Space);
        dbContext.AddRange(warm, cold, limit);
        await dbContext.SaveChangesAsync();
        await RecordReadingAsync(dbContext, fixture, 8_000m, UtcDate(2026, 10, 31), warm.Id);
        await RecordReadingAsync(dbContext, fixture, 600m, UtcDate(2026, 10, 31), cold.Id);

        var result = await RecordReadingsAsync(
            dbContext,
            fixture,
            new MeterReadingRequest(fixture.Resource.Id, 8_100m, warm.Id),
            new MeterReadingRequest(fixture.Resource.Id, 660m, cold.Id));

        await Assert.That(result.Value.Select(item => (item.Name, item.Meter.Name, item.CalculatedConsumption)))
            .IsEquivalentTo(new (string, string?, decimal)[] { (fixture.Resource.Name, "Warm", 100m), (fixture.Resource.Name, "Cold", 60m) });
        await Assert.That(limit.LastOccurrence).IsNotNull();
    }

    [Test]
    public async Task OneInvalidReadingKeepsAllFromBeingSavedAndNamesItsMeter()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var warm = Meter.Create(fixture.Space, fixture.Resource, "Warm", "Bathroom");
        var cold = Meter.Create(fixture.Space, fixture.Resource, "Cold", "Bathroom");
        dbContext.AddRange(warm, cold);
        await dbContext.SaveChangesAsync();
        await RecordReadingAsync(dbContext, fixture, 600m, UtcDate(2026, 10, 31), cold.Id);

        var decreasing = await RecordReadingsAsync(
            dbContext,
            fixture,
            new MeterReadingRequest(fixture.Resource.Id, 8_100m, warm.Id),
            new MeterReadingRequest(fixture.Resource.Id, 599m, cold.Id));
        var unclear = await RecordReadingsAsync(dbContext, fixture, new MeterReadingRequest(fixture.Resource.Id, 1m));

        await Assert.That(decreasing.Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(decreasing.Error.Description).StartsWith($"Bathroom · {fixture.Resource.Name} · Cold: ");
        await Assert.That(unclear.Error.Description).StartsWith($"{fixture.Resource.Name}: ");
        await using var verification = PostgreSqlTestDatabase.CreateDbContext();
        await Assert.That(await verification.Consumptions.CountAsync()).IsEqualTo(1);
    }

    [Test]
    public async Task ReferencesContainThePreviousReadingOfEachMeterInTheSpace()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var warm = Meter.Create(fixture.Space, fixture.Resource, "Warm");
        var cold = Meter.Create(fixture.Space, fixture.Resource, "Cold");
        var unused = Meter.Create(fixture.Space, fixture.Resource, "Unused");
        dbContext.AddRange(warm, cold, unused);
        await dbContext.SaveChangesAsync();
        await RecordReadingAsync(dbContext, fixture, 100m, UtcDate(2025, 12, 31), warm.Id);
        var edited = await RecordReadingAsync(dbContext, fixture, 130m, UtcDate(2026, 1, 31), warm.Id);
        await RecordReadingAsync(dbContext, fixture, 9m, UtcDate(2026, 2, 28), cold.Id);
        var handler = new ReferencesHandler(dbContext, fixture.CurrentUser);

        var created = await handler.HandleAsync(new DateOnly(2026, 1, 31), null, CancellationToken.None);
        var changed = await handler.HandleAsync(new DateOnly(2026, 1, 31), edited.Value.Id, CancellationToken.None);
        var unknown = await handler.HandleAsync(new DateOnly(2026, 1, 31), Guid.CreateVersion7(), CancellationToken.None);
        var otherUser = new CurrentUser { User = new SimpleAuthUser(fixture.User.Id, "other", Guid.CreateVersion7(), "Other", null, true) };
        var otherSpace = await new ReferencesHandler(dbContext, otherUser).HandleAsync(new DateOnly(2026, 1, 31), null, CancellationToken.None);

        await Assert.That(created.Value).IsEquivalentTo(new ConsumptionReferenceResponse[]
        {
            new(warm.Id, ConsumptionValueType.Absolute, new(130m, UtcDate(2026, 1, 31)), null),
            new(cold.Id, ConsumptionValueType.Absolute, null, null)
        });
        await Assert.That(changed.Value.Single(item => item.MeterId == warm.Id).PreviousReading)
            .IsEqualTo(new Kijk.Domain.Services.PreviousReading(100m, UtcDate(2025, 12, 31)));
        await Assert.That(unknown.Error.Type).IsEqualTo(ErrorType.NotFound);
        await Assert.That(otherSpace.Value).IsEmpty();
    }

    [Test]
    [Arguments(12, 3)]
    [Arguments(2, 2)]
    public async Task AReplacedMeterCountsBothTheOldAndTheNewOne(int current, int expectedEntries)
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        await RecordReadingAsync(dbContext, fixture, 900m, UtcDate(2026, 10, 31));

        var result = await RecordReadingsAsync(
            dbContext,
            fixture,
            new MeterReadingRequest(fixture.Resource.Id, current, Replacement: new MeterReplacementRequest(950m, 2m)));

        await Assert.That(result.Value.Count).IsEqualTo(expectedEntries);
        await Assert.That(result.Value.Sum(item => item.CalculatedConsumption)).IsEqualTo(50m + current - 2m);
        dbContext.ChangeTracker.Clear();
        var list = await new ListHandler(dbContext, fixture.CurrentUser).HandleAsync(2026, CancellationToken.None);
        await Assert.That(list.Value[0].CalculatedMeterReading).IsEqualTo(current);
        await Assert.That(list.Value.Single(item => item.StartsNewMeterSegment).Value).IsEqualTo(2m);
    }

    [Test]
    public async Task AnAmountCountsWithoutAReadingAndAddsToTheLastOne()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var read = Meter.Create(fixture.Space, fixture.Resource, "Read");
        var unread = Meter.Create(fixture.Space, fixture.Resource, "Unread");
        dbContext.AddRange(read, unread);
        await dbContext.SaveChangesAsync();
        await RecordReadingAsync(dbContext, fixture, 600m, UtcDate(2026, 10, 31), read.Id);

        var result = await RecordReadingsAsync(
            dbContext,
            fixture,
            new MeterReadingRequest(fixture.Resource.Id, 20m, read.Id, ValueType: MeterReadingValueTypes.Relative),
            new MeterReadingRequest(fixture.Resource.Id, 5m, unread.Id, ValueType: MeterReadingValueTypes.Relative));

        await Assert.That(result.Value.Select(item => (item.Meter.Name, item.CalculatedConsumption)))
            .IsEquivalentTo(new (string?, decimal)[] { ("Read", 20m), ("Unread", 5m) });
        dbContext.ChangeTracker.Clear();
        var list = await new ListHandler(dbContext, fixture.CurrentUser).HandleAsync(2026, CancellationToken.None);
        await Assert.That(list.Value.First(item => item.Meter.Id == read.Id).CalculatedMeterReading).IsEqualTo(620m);
    }

    [Test]
    public async Task ADescriptionBelongsToTheCurrentReadingAndCanBeChangedAndRemoved()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        await RecordReadingAsync(dbContext, fixture, 900m, UtcDate(2026, 10, 31));

        var recorded = await RecordReadingsAsync(
            dbContext,
            fixture,
            new MeterReadingRequest(fixture.Resource.Id, 12m, Replacement: new MeterReplacementRequest(950m, 2m), Description: " New fridge "));

        await Assert.That(string.Join('|', recorded.Value.Select(item => item.Description))).IsEqualTo("||New fridge");
        var id = recorded.Value[^1].Id;
        var unchanged = await UpdateAsync(dbContext, fixture, id, new UpdateConsumptionRequest(null, 13m, null, null, null));
        await Assert.That(unchanged.Value.Description).IsEqualTo("New fridge");
        var changed = await UpdateAsync(dbContext, fixture, id, new UpdateConsumptionRequest(null, null, null, null, null, Description: "New freezer"));
        await Assert.That(changed.Value.Description).IsEqualTo("New freezer");
        var removed = await UpdateAsync(dbContext, fixture, id, new UpdateConsumptionRequest(null, null, null, null, null, Description: " "));
        await Assert.That(removed.Value.Description).IsNull();
    }

    [Test]
    public async Task EntriesWithoutANameUseTheOneOfTheResource()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);

        var result = await RecordReadingsAsync(dbContext, fixture, new MeterReadingRequest(fixture.Resource.Id, 5m));

        await Assert.That(result.Value.Single().Name).IsEqualTo(fixture.Resource.Name);
    }

    private static Task<Result<List<ConsumptionResponse>>> RecordReadingsAsync(
        AppDbContext dbContext,
        TestFixture fixture,
        params MeterReadingRequest[] readings) =>
        new RecordReadingsHandler(dbContext, fixture.CurrentUser, MeterClock, NullLogger<RecordReadingsHandler>.Instance)
            .HandleAsync(new RecordReadingsRequest(UtcDate(2026, 11, 30), readings), CancellationToken.None);
}
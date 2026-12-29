using Kijk.Application.Consumptions.Delete;
using Kijk.Application.Consumptions.Export;
using Kijk.Application.Consumptions.List;
using Kijk.Application.Consumptions.RecordReadings;
using Kijk.Application.Consumptions.Statistics;
using Kijk.Application.Consumptions.Update;
using Kijk.Domain.Entities;
using Kijk.Domain.ValueObjects;
using Kijk.Infrastructure.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using TUnit.Assertions.Enums;

namespace Kijk.IntegrationTests.Persistence;

[NotInParallel]
public partial class ConsumptionWorkflowTests
{
    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [After(Class)]
    public static Task StopDatabase() => PostgreSqlTestDatabase.StopAsync();

    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task ExportMonthIncludesOnlyActiveSpaceAndRequestedMonth()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var create = CreateHandler(dbContext, fixture.CurrentUser, TimeProvider.System);

        await CreateAsync(create, "Earlier", 10m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 9, 1));
        await CreateAsync(create, "Later", 20m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 9, 20));
        await CreateAsync(create, "Other month", 30m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 10, 1));

        var result = await new ExportHandler(dbContext, fixture.CurrentUser)
            .MonthAsync(2026, "september", CancellationToken.None);

        await Assert.That(result.IsSuccess).IsTrue();
        var csv = System.Text.Encoding.UTF8.GetString(result.Value.Content);
        await Assert.That(result.Value.FileName).IsEqualTo("consumptions-2026-09.csv");
        await Assert.That(csv).Contains("Later");
        await Assert.That(csv).Contains("Earlier");
        await Assert.That(csv).DoesNotContain("Other month");
        await Assert.That(csv.IndexOf("Later", StringComparison.Ordinal)).IsLessThan(csv.IndexOf("Earlier", StringComparison.Ordinal));
    }

    [Test]
    public async Task ListReturnsTheYearWithTheNewestConsumptionFirst()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var create = CreateHandler(dbContext, fixture.CurrentUser, TimeProvider.System);

        await CreateAsync(create, "Last year", 10m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2025, 12, 31));
        await CreateAsync(create, "Earlier", 10m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 9, 1));
        await CreateAsync(create, "Later", 20m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 9, 20));

        var result = await new ListHandler(dbContext, fixture.CurrentUser)
            .HandleAsync(2026, CancellationToken.None);

        await Assert.That(result.IsSuccess).IsTrue();
        await Assert.That(result.Value.Count).IsEqualTo(2);
        await Assert.That(result.Value[0].Name).IsEqualTo("Later");
        await Assert.That(result.Value[1].Name).IsEqualTo("Earlier");
    }

    [Test]
    public async Task ExportByIdRejectsConsumptionFromAnotherSpace()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var otherSpace = Space.Create("Other space");
        var cubicMeter = await dbContext.Units.SingleAsync(unit => unit.Id == new Guid("11111111-1111-4111-8111-111111111113"));
        var otherResource = new Resource
        {
            Name = "Gas",
            Unit = cubicMeter,
            Color = "#334455",
            Icon = "flame",
            CreatorType = CreatorType.User,
            Space = otherSpace
        };
        var foreignConsumption = Consumption.Create(
            "Foreign",
            Meter.Create(otherSpace, otherResource),
            UtcDate(2026, 9, 2),
            new ConsumptionReading(42m, ConsumptionValueType.Relative, 42m));
        dbContext.AddRange(otherSpace, otherResource, foreignConsumption);
        await dbContext.SaveChangesAsync();

        var result = await new ExportHandler(dbContext, fixture.CurrentUser)
            .HandleAsync(foreignConsumption.Id, CancellationToken.None);

        await Assert.That(result.IsError).IsTrue();
        await Assert.That(result.Error.Type).IsEqualTo(ErrorType.NotFound);
    }

    [Test]
    public async Task StatsAggregateCalculatedConsumptionByMonth()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var clock = new MutableTimeProvider(new DateTimeOffset(2026, 9, 8, 12, 0, 0, TimeSpan.Zero));
        var create = CreateHandler(dbContext, fixture.CurrentUser, clock);

        await CreateAsync(create, "January baseline", 1_000m, MeterReadingValueTypes.Absolute, fixture.Resource.Id, UtcDate(2024, 1, 1));
        await CreateAsync(create, "January relative", 20m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2024, 1, 10));
        await CreateAsync(create, "January reading", 1_060m, MeterReadingValueTypes.Absolute, fixture.Resource.Id, UtcDate(2024, 1, 20));
        await CreateAsync(create, "February relative", 30m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2024, 2, 10));

        var result = await new StatisticsHandler(dbContext, fixture.CurrentUser)
            .HandleAsync(2024, "January", CancellationToken.None);

        await Assert.That(result.IsSuccess).IsTrue();
        var stats = result.Value.Stats.Single(item => item.Resource.Id == fixture.Resource.Id);
        await Assert.That(stats.MonthTotal).IsEqualTo(60m);
    }

    [Test]
    [Arguments("March", 45, 0.2455, 0.6071)]
    [Arguments("January", 30, 25.6129, null)]
    [Arguments("December", 0, null, null)]
    public async Task StatsCompareTheDailyAverageWithTheMonthBeforeAndThePreviousYear(string month, int total, double? previousMonth, double? previousYear)
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var clock = new MutableTimeProvider(new DateTimeOffset(2026, 9, 8, 12, 0, 0, TimeSpan.Zero));
        var create = CreateHandler(dbContext, fixture.CurrentUser, clock);
        await CreateAsync(create, "Last January", 25m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2025, 1, 31));
        await CreateAsync(create, "Last March", 29m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2025, 3, 1));
        await CreateAsync(create, "December", 10m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2025, 12, 1));
        await CreateAsync(create, "January", 30m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 1, 1));
        await CreateAsync(create, "February", 40m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 2, 1));
        await CreateAsync(create, "March", 45m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 3, 1));

        var result = await new StatisticsHandler(dbContext, fixture.CurrentUser).HandleAsync(2026, month, CancellationToken.None);

        var stats = result.Value.Stats.Single();
        await Assert.That(stats.MonthTotal).IsEqualTo(total);
        await Assert.That(stats.PreviousMonthChange).IsEqualTo((decimal?)previousMonth);
        await Assert.That(stats.PreviousYearChange).IsEqualTo((decimal?)previousYear);
    }

    [Test]
    public async Task StatsCalculateDrivenKilometersFromOdometerReadings()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var kilometer = await dbContext.Units.SingleAsync(unit => unit.Id == new Guid("44444444-4444-4444-8444-444444444442"));
        var car = new Resource
        {
            Name = "Car",
            Unit = kilometer,
            Color = "#445566",
            Icon = "car",
            CreatorType = CreatorType.User,
            Space = fixture.Space
        };
        dbContext.Add(car);
        await dbContext.SaveChangesAsync();
        var clock = new MutableTimeProvider(new DateTimeOffset(2026, 9, 8, 12, 0, 0, TimeSpan.Zero));
        var create = CreateHandler(dbContext, fixture.CurrentUser, clock);

        await CreateAsync(create, "Start", 55_831m, MeterReadingValueTypes.Absolute, car.Id, UtcDate(2026, 1, 1));
        await CreateAsync(create, "January", 57_169m, MeterReadingValueTypes.Absolute, car.Id, UtcDate(2026, 1, 31));
        await CreateAsync(create, "February", 58_248m, MeterReadingValueTypes.Absolute, car.Id, UtcDate(2026, 2, 28));
        await CreateAsync(create, "March", 59_342m, MeterReadingValueTypes.Absolute, car.Id, UtcDate(2026, 3, 31));

        var result = await new StatisticsHandler(dbContext, fixture.CurrentUser)
            .HandleAsync(2026, "March", CancellationToken.None);

        await Assert.That(result.IsSuccess).IsTrue();
        var stats = result.Value.Stats.Single(item => item.Resource.Id == car.Id);
        await Assert.That(stats.Resource.Unit).IsEqualTo("km");
        await Assert.That(stats.MonthTotal).IsEqualTo(1_094m);
        // 1,094 km in the 31 days since the February reading.
        await Assert.That(stats.DailyAverage).IsEqualTo(35.2903m);
        // More kilometers than the 1,079 in February, but fewer per day.
        await Assert.That(stats.PreviousMonthChange).IsEqualTo(-0.0842m);
        await Assert.That(stats.PreviousYearChange).IsNull();

        var dashboard = await new Kijk.Application.Dashboard.Queries.QueriesHandler(dbContext, fixture.CurrentUser)
            .ConsumptionsAsync(2026, CancellationToken.None);
        await Assert.That(dashboard.Value.OrderBy(item => item.Month).Select(item => item.DailyAverage))
            .IsEquivalentTo(new decimal?[] { 44.6m, 38.5357m, 35.2903m }, CollectionOrdering.Matching);
    }

    [Test]
    public async Task LimitOccurrenceIsRecordedAgainOnlyAfterFallingBelowThreshold()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var limit = Limit.Create(
            new LimitSettings("Monthly electricity", null, 50m, Period.Month, true),
            fixture.Resource,
            fixture.User,
            fixture.Space);
        dbContext.Limits.Add(limit);
        await dbContext.SaveChangesAsync();

        var firstOccurrence = new DateTimeOffset(2026, 9, 8, 12, 0, 0, TimeSpan.Zero);
        var clock = new MutableTimeProvider(firstOccurrence);
        var create = CreateHandler(dbContext, fixture.CurrentUser, clock);
        await CreateAsync(create, "Below limit", 30m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 9, 1));
        await Assert.That(limit.LastOccurrence).IsNull();

        await CreateAsync(create, "Cross limit", 25m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 9, 2));
        await Assert.That(limit.LastOccurrence).IsEqualTo(firstOccurrence.UtcDateTime);

        clock.UtcNow = firstOccurrence.AddHours(1);
        await CreateAsync(create, "Remain above", 10m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 9, 3));
        await Assert.That(limit.LastOccurrence).IsEqualTo(firstOccurrence.UtcDateTime);

        var crossingEntry = await dbContext.Consumptions.SingleAsync(item => item.Name == "Cross limit");
        await new DeleteHandler(dbContext, fixture.CurrentUser, clock, NullLogger<DeleteHandler>.Instance)
            .HandleAsync(crossingEntry.Id, CancellationToken.None);

        var secondOccurrence = firstOccurrence.AddHours(2);
        clock.UtcNow = secondOccurrence;
        await CreateAsync(create, "Cross again", 15m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 9, 4));
        await Assert.That(limit.LastOccurrence).IsEqualTo(secondOccurrence.UtcDateTime);
    }

    [Test]
    public async Task LimitHistoryUsesNormalizedConsumptionAcrossYearsAndReevaluatesCorrections()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var clock = new MutableTimeProvider(new DateTimeOffset(2026, 9, 8, 12, 0, 0, TimeSpan.Zero));
        var create = CreateHandler(dbContext, fixture.CurrentUser, clock);
        await CreateAsync(create, "Old baseline", 1_000m, MeterReadingValueTypes.Absolute, fixture.Resource.Id, UtcDate(2025, 12, 1));
        await CreateAsync(create, "Old usage", 1_060m, MeterReadingValueTypes.Absolute, fixture.Resource.Id, UtcDate(2025, 12, 20));
        await CreateAsync(create, "Current usage", 1_080m, MeterReadingValueTypes.Absolute, fixture.Resource.Id, UtcDate(2026, 9, 1));
        await CreateAsync(create, "Future usage", 500m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2027, 1, 1));

        var result = await new Kijk.Application.Limits.Create.CreateHandler(
                dbContext, fixture.CurrentUser, clock,
                NullLogger<Kijk.Application.Limits.Create.CreateHandler>.Instance)
            .HandleAsync(new Kijk.Application.Limits.Create.CreateLimitRequest(
                "Monthly electricity", null, 50m, Period.Month, true, fixture.Resource.Id), CancellationToken.None);

        await Assert.That(result.IsSuccess).IsTrue();
        await Assert.That(result.Value.ActualValue).IsEqualTo(20m);
        await Assert.That(result.Value.IsExceeded).IsFalse();
        await Assert.That(result.Value.LastOccurrence).IsNull();
        await Assert.That(result.Value.History.Count).IsEqualTo(2);
        await Assert.That(result.Value.History[0].IsComplete).IsFalse();
        await Assert.That(result.Value.History[1].ActualValue).IsEqualTo(60m);
        await Assert.That(result.Value.History[1].IsExceeded).IsTrue();
        await Assert.That(result.Value.History[1].IsComplete).IsTrue();

        var oldUsage = await dbContext.Consumptions.SingleAsync(item => item.Name == "Old usage");
        var correction = await new UpdateHandler(dbContext, fixture.CurrentUser, clock,
                new Kijk.Application.Units.Shared.UnitsNetConversionService(), NullLogger<UpdateHandler>.Instance)
            .HandleAsync(oldUsage.Id, new UpdateConsumptionRequest(null, 1_040m, UpdateConsumptionValueTypes.Absolute, null, null), CancellationToken.None);
        await Assert.That(correction.IsSuccess).IsTrue();

        var details = await new Kijk.Application.Limits.Queries.QueriesHandler(dbContext, fixture.CurrentUser, clock)
            .DetailsAsync(result.Value.Id, CancellationToken.None);
        await Assert.That(details.Value.History[1].ActualValue).IsEqualTo(40m);
        await Assert.That(details.Value.History[1].IsExceeded).IsFalse();
        await Assert.That(details.Value.ActualValue).IsEqualTo(40m);

        foreach (var period in new[] { Period.Quarter, Period.Year })
        {
            var updated = await new Kijk.Application.Limits.Update.UpdateHandler(dbContext, fixture.CurrentUser, clock)
                .HandleAsync(result.Value.Id, new Kijk.Application.Limits.Update.UpdateLimitRequest(
                    "Electricity", null, 40m, period, true), CancellationToken.None);
            await Assert.That(updated.IsSuccess).IsTrue();
            await Assert.That(updated.Value.History.Count).IsEqualTo(2);
            await Assert.That(updated.Value.History[0].IsComplete).IsFalse();
            await Assert.That(updated.Value.History[0].ActualValue).IsEqualTo(40m);
            await Assert.That(updated.Value.History[1].ActualValue).IsEqualTo(40m);
            await Assert.That(updated.Value.History[1].IsExceeded).IsTrue();
            await Assert.That(updated.Value.History[1].IsComplete).IsTrue();
        }
    }

    [Test]
    public async Task CreateUpdateAndDeleteRecalculateLaterAbsoluteReading()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var clock = new MutableTimeProvider(DateTimeOffset.UtcNow);
        var create = CreateHandler(dbContext, fixture.CurrentUser, clock);

        await CreateAsync(create, "Baseline", 1_000m, MeterReadingValueTypes.Absolute, fixture.Resource.Id, UtcDate(2026, 9, 1));
        await CreateAsync(create, "Later reading", 1_100m, MeterReadingValueTypes.Absolute, fixture.Resource.Id, UtcDate(2026, 9, 20));
        await AssertCalculatedAsync(dbContext, "Later reading", 100m);

        await CreateAsync(create, "Intervening usage", 30m, MeterReadingValueTypes.Relative, fixture.Resource.Id, UtcDate(2026, 9, 10));
        await AssertCalculatedAsync(dbContext, "Later reading", 70m);

        var relative = await dbContext.Consumptions.SingleAsync(item => item.Name == "Intervening usage");
        var updateResult = await new UpdateHandler(dbContext, fixture.CurrentUser, clock,
                new Kijk.Application.Units.Shared.UnitsNetConversionService(), NullLogger<UpdateHandler>.Instance)
            .HandleAsync(relative.Id, new UpdateConsumptionRequest(null, 40m, UpdateConsumptionValueTypes.Relative, null, null), CancellationToken.None);
        await Assert.That(updateResult.IsSuccess).IsTrue();
        await AssertCalculatedAsync(dbContext, "Later reading", 60m);

        var deleteResult = await new DeleteHandler(dbContext, fixture.CurrentUser, clock, NullLogger<DeleteHandler>.Instance)
            .HandleAsync(relative.Id, CancellationToken.None);
        await Assert.That(deleteResult.IsSuccess).IsTrue();
        await AssertCalculatedAsync(dbContext, "Later reading", 100m);
    }

    private static EntryRecorder CreateHandler(AppDbContext dbContext, CurrentUser currentUser, TimeProvider timeProvider) =>
        new(dbContext, new RecordReadingsHandler(dbContext, currentUser, timeProvider, NullLogger<RecordReadingsHandler>.Instance));

    private static DateTime UtcDate(int year, int month, int day) => new(year, month, day, 0, 0, 0, DateTimeKind.Utc);

    private static async Task CreateAsync(
        EntryRecorder recorder,
        string name,
        decimal value,
        MeterReadingValueTypes valueType,
        Guid resourceId,
        DateTime date)
    {
        var result = await recorder.Handler.HandleAsync(
            new RecordReadingsRequest(date, [new MeterReadingRequest(resourceId, value, ValueType: valueType)]),
            CancellationToken.None);
        await Assert.That(result.IsSuccess).IsTrue();

        // New entries carry the name of their resource; the tests tell them apart by an own one.
        var entry = await recorder.DbContext.Consumptions.SingleAsync(item => item.Id == result.Value.Entries.Single().Id);
        entry.Name = name;
        await recorder.DbContext.SaveChangesAsync();
    }

    private sealed record EntryRecorder(AppDbContext DbContext, RecordReadingsHandler Handler);

    private static async Task AssertCalculatedAsync(AppDbContext dbContext, string name, decimal expected)
    {
        var value = await dbContext.Consumptions
            .Where(item => item.Name == name)
            .Select(item => item.CalculatedConsumption)
            .SingleAsync();
        await Assert.That(value).IsEqualTo(expected);
    }

    private static async Task<TestFixture> CreateFixtureAsync(AppDbContext dbContext)
    {
        var space = Space.Create("Integration space");
        var kilowattHour = await dbContext.Units.SingleAsync(unit => unit.Id == new Guid("22222222-2222-4222-8222-222222222222"));
        var resource = new Resource
        {
            Name = "Electricity",
            Unit = kilowattHour,
            Color = "#112233",
            Icon = "zap",
            CreatorType = CreatorType.User,
            Space = space
        };
        var user = User.Init("integration-auth", "Integration user", "integration@example.test");
        dbContext.AddRange(space, resource, user);
        await dbContext.SaveChangesAsync();

        return new TestFixture(
            space,
            resource,
            user,
            new CurrentUser { User = new SimpleAuthUser(user.Id, user.AuthId, space.Id, user.Name, user.Email, true) });
    }

    private sealed record TestFixture(Space Space, Resource Resource, User User, CurrentUser CurrentUser);

    private sealed class MutableTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public DateTimeOffset UtcNow { get; set; } = utcNow;

        public override DateTimeOffset GetUtcNow() => UtcNow;
    }
}
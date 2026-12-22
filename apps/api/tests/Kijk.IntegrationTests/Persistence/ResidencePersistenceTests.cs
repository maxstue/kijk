using Kijk.Application.Consumptions.Record;
using Kijk.Application.Consumptions.Update;
using Kijk.Application.Spaces.Shared;
using Kijk.Domain.Entities;
using Kijk.Domain.ValueObjects;
using Kijk.Infrastructure.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;

namespace Kijk.IntegrationTests.Persistence;

[NotInParallel]
public class ResidencePersistenceTests
{
    private static readonly DateOnly MoveDay = new(2026, 3, 29);

    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [Before(Test)]
    public Task ResetDatabase() => PostgreSqlTestDatabase.ResetAsync();

    [Test]
    public async Task OverlappingResidencesKeepSeparateReadingsOfOneResourceOnTheMoveDay()
    {
        var fixture = await CreateFixtureAsync();
        await using (var dbContext = PostgreSqlTestDatabase.CreateDbContext())
        {
            var space = await dbContext.Spaces.SingleAsync(item => item.Id == fixture.SpaceId);
            var resource = await dbContext.Resources.SingleAsync(item => item.Id == fixture.ResourceId);
            var old = Residence.Create(space, "Old flat", new DateOnly(2020, 1, 1), MoveDay).Value;
            var next = Residence.Create(space, "New flat", MoveDay).Value;
            var oldMeter = MeterSeries.Create(space, resource, residence: old, isDefault: true).Value;
            var newMeter = MeterSeries.Create(space, resource, residence: next).Value;
            var secondMeter = MeterSeries.Create(space, resource, "Garden", next).Value;
            dbContext.AddRange(CreateEntry(oldMeter, 5000m), CreateEntry(newMeter, 12m), CreateEntry(secondMeter, 0m));
            old.Close(MoveDay, DateTime.UtcNow);
            await dbContext.SaveChangesAsync();
        }

        await using (var dbContext = PostgreSqlTestDatabase.CreateDbContext())
        {
            var entries = await dbContext.Consumptions.Include(item => item.MeterSeries.Residence).ToListAsync();
            await Assert.That(entries.Count).IsEqualTo(3);
            await Assert.That(entries.All(item => DateOnly.FromDateTime(item.Date) == MoveDay)).IsTrue();
            await Assert.That(entries.Single(item => item.Value == 5000m).MeterSeries.Residence!.EndDate).IsEqualTo(MoveDay);
            await Assert.That(entries.Single(item => item.Value == 5000m).MeterSeries.IsArchived).IsTrue();
            await Assert.That(entries.Single(item => item.Value == 12m).MeterSeries.Residence!.StartDate).IsEqualTo(MoveDay);
        }
    }

    [Test]
    public async Task DatabaseRejectsPartsOfAnotherSpaceAndUsedResidences()
    {
        var own = await CreateFixtureAsync();
        var foreign = await CreateFixtureAsync();
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var space = await dbContext.Spaces.SingleAsync(item => item.Id == own.SpaceId);
        var resource = await dbContext.Resources.SingleAsync(item => item.Id == own.ResourceId);
        var user = await dbContext.Users.SingleAsync(item => item.Id == own.UserId);
        var residence = Residence.Create(space, "Flat", null).Value;
        var series = MeterSeries.Create(space, resource, residence: residence, isDefault: true).Value;
        var limit = Limit.Create(new LimitSettings("Flat limit", null, 5m, Period.Month, true), resource, user, space, residence);
        dbContext.AddRange(CreateEntry(series, 1m), limit);
        await dbContext.SaveChangesAsync();

        await AssertRejectedAsync($"UPDATE consumptions SET space_id = '{foreign.SpaceId}'", PostgresErrorCodes.ForeignKeyViolation);
        await AssertRejectedAsync($"UPDATE consumptions SET resource_id = '{foreign.ResourceId}'", PostgresErrorCodes.ForeignKeyViolation);
        await AssertRejectedAsync($"UPDATE limits SET space_id = '{foreign.SpaceId}'", PostgresErrorCodes.ForeignKeyViolation);
        await AssertRejectedAsync(
            $"INSERT INTO meter_series (id, space_id, resource_id, is_default) VALUES (gen_random_uuid(), '{own.SpaceId}', '{foreign.ResourceId}', false)",
            PostgresErrorCodes.IntegrityConstraintViolation);
        await AssertRejectedAsync(
            $"INSERT INTO meter_series (id, space_id, resource_id, residence_id, is_default) VALUES (gen_random_uuid(), '{foreign.SpaceId}', '{foreign.ResourceId}', '{residence.Id}', false)",
            PostgresErrorCodes.ForeignKeyViolation);
        await AssertRejectedAsync(
            $"INSERT INTO meter_series (id, space_id, resource_id, is_default) VALUES (gen_random_uuid(), '{own.SpaceId}', '{own.ResourceId}', true)",
            PostgresErrorCodes.UniqueViolation);
        await AssertRejectedAsync("UPDATE residences SET start_date = '2026-02-01', end_date = '2026-01-31'", PostgresErrorCodes.CheckViolation);

        async Task AssertRejectedAsync(string sql, string sqlState)
        {
            var exception = await Assert.ThrowsAsync<PostgresException>(() => dbContext.Database.ExecuteSqlRawAsync(sql));
            await Assert.That(exception!.SqlState).IsEqualTo(sqlState);
        }

        // RESTRICT reports its own state since PostgreSQL 18, so only the failure itself counts here.
        await Assert.ThrowsAsync<PostgresException>(() => dbContext.Database.ExecuteSqlRawAsync("DELETE FROM residences"));
        await Assert.That(await dbContext.Residences.CountAsync()).IsEqualTo(1);
    }

    [Test]
    public async Task ErasingASpaceDeletesItsResidencesAndSeriesOnly()
    {
        var erased = await CreateFixtureAsync();
        var kept = await CreateFixtureAsync();
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        foreach (var fixture in new[] { erased, kept })
        {
            var space = await dbContext.Spaces.SingleAsync(item => item.Id == fixture.SpaceId);
            var resource = await dbContext.Resources.SingleAsync(item => item.Id == fixture.ResourceId);
            var residence = Residence.Create(space, "Flat", null).Value;
            dbContext.Add(CreateEntry(MeterSeries.Create(space, resource, residence: residence, isDefault: true).Value, 1m));
        }
        await dbContext.SaveChangesAsync();

        await SpaceDataEraser.EraseAsync(dbContext, erased.SpaceId, CancellationToken.None);

        await Assert.That(await dbContext.Residences.Select(item => item.SpaceId).ToListAsync()).IsEquivalentTo([kept.SpaceId]);
        await Assert.That(await dbContext.MeterSeries.Select(item => item.SpaceId).ToListAsync()).IsEquivalentTo([kept.SpaceId]);
        await Assert.That(await dbContext.Consumptions.Select(item => item.SpaceId).ToListAsync()).IsEquivalentTo([kept.SpaceId]);
    }

    [Test]
    public async Task ParallelFirstEntriesShareOneDefaultSeries()
    {
        var fixture = await CreateFixtureAsync();

        var results = await Task.WhenAll(Enumerable.Range(1, 6).Select(async day =>
        {
            await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
            return await RecordAsync(dbContext, fixture, new DateTime(2026, 1, day, 0, 0, 0, DateTimeKind.Utc));
        }));

        await Assert.That(results.All(result => result.IsSuccess)).IsTrue();
        await using var check = PostgreSqlTestDatabase.CreateDbContext();
        var series = await check.MeterSeries.SingleAsync();
        await Assert.That(series is { IsDefault: true, ResidenceId: null }).IsTrue();
        await Assert.That(await check.Consumptions.CountAsync(item => item.MeterSeriesId == series.Id)).IsEqualTo(6);
    }

    [Test]
    public async Task ClosedSeriesRejectsNewEntriesButKeepsCorrectionsPossible()
    {
        var fixture = await CreateFixtureAsync();
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        await RecordAsync(dbContext, fixture, new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc));
        var entry = await dbContext.Consumptions.Include(item => item.MeterSeries).SingleAsync();
        entry.MeterSeries.Close(DateTime.UtcNow);
        await dbContext.SaveChangesAsync();

        var rejected = await RecordAsync(dbContext, fixture, new DateTime(2026, 1, 2, 0, 0, 0, DateTimeKind.Utc));
        var corrected = await new UpdateHandler(
                dbContext, fixture.CurrentUser, TimeProvider.System, new Kijk.Application.Units.Shared.UnitsNetConversionService(), NullLogger<UpdateHandler>.Instance)
            .HandleAsync(entry.Id, new UpdateConsumptionRequest(null, 8m, null, null, new DateTime(2026, 1, 3, 0, 0, 0, DateTimeKind.Utc)), CancellationToken.None);

        await Assert.That(rejected.Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That(corrected.IsSuccess).IsTrue();
        await Assert.That(await dbContext.Consumptions.CountAsync()).IsEqualTo(1);
    }

    private static Task<Result<Kijk.Application.Consumptions.Shared.ConsumptionResponse>> RecordAsync(AppDbContext dbContext, Fixture fixture, DateTime date) =>
        new RecordHandler(dbContext, fixture.CurrentUser, TimeProvider.System, NullLogger<RecordHandler>.Instance)
            .HandleAsync(new CreateConsumptionRequest("Entry", 5m, CreateConsumptionValueTypes.Relative, fixture.ResourceId, date), CancellationToken.None);

    private static Consumption CreateEntry(MeterSeries series, decimal value) =>
        Consumption.Create(
            "Reading",
            series,
            MoveDay.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc),
            new ConsumptionReading(value, ConsumptionValueType.Absolute, CalculatedConsumption: 0m, StartsNewMeterSegment: true));

    private static async Task<Fixture> CreateFixtureAsync()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var space = Space.Create("Space");
        var unit = await dbContext.Units.SingleAsync(item => item.Id == new Guid("22222222-2222-4222-8222-222222222222"));
        var resource = new Resource { Name = "Electricity", Unit = unit, Color = "#112233", Icon = "zap", CreatorType = CreatorType.User, Space = space };
        var user = User.Init($"auth-{Guid.NewGuid()}", "Tester", null);
        dbContext.AddRange(space, resource, user);
        await dbContext.SaveChangesAsync();
        return new Fixture(
            space.Id,
            resource.Id,
            user.Id,
            new CurrentUser { User = new SimpleAuthUser(user.Id, user.AuthId, space.Id, user.Name, user.Email, true) });
    }

    private sealed record Fixture(Guid SpaceId, Guid ResourceId, Guid UserId, CurrentUser CurrentUser);
}
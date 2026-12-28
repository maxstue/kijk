using System.Text;
using Kijk.Application.Consumptions.Export;
using Kijk.Application.Consumptions.Import;
using Kijk.Application.Consumptions.ImportTemplate;
using Kijk.Application.Consumptions.List;
using Kijk.Application.Consumptions.RecordReadings;
using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Consumptions.Statistics;
using Kijk.Application.Consumptions.Update;
using Kijk.Application.Dashboard.MissingEntries;
using Kijk.Application.Spaces.Shared;
using Kijk.Application.Units.Shared;
using Kijk.Domain.Entities;
using Kijk.Domain.ValueObjects;
using Kijk.Infrastructure.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;

namespace Kijk.IntegrationTests.Persistence;

// Several meters of one resource: readings are separate, totals and limits are shared.
public partial class ConsumptionWorkflowTests
{
    private static readonly MutableTimeProvider MeterClock = new(new DateTimeOffset(2026, 11, 30, 12, 0, 0, TimeSpan.Zero));

    [Test]
    public async Task ReadingsStaySeparatePerMeterWhileTotalsAndLimitsCoverTheResource()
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
        await RecordReadingAsync(dbContext, fixture, 8_100m, UtcDate(2026, 11, 30), warm.Id);
        await Assert.That(limit.LastOccurrence).IsNull();
        var last = await RecordReadingAsync(dbContext, fixture, 660m, UtcDate(2026, 11, 30), cold.Id);

        await Assert.That(last.Value.CalculatedConsumption).IsEqualTo(60m);
        await Assert.That(last.Value.Meter).IsEqualTo(new ConsumptionMeterResponse(cold.Id, "Cold", "Bathroom"));
        await Assert.That(limit.LastOccurrence).IsNotNull();

        var list = await new ListHandler(dbContext, fixture.CurrentUser).HandleAsync(2026, CancellationToken.None);
        await Assert.That(list.Value.Where(item => item.Date.Month == 11).Select(item => (item.Meter.Name, item.CalculatedMeterReading)))
            .IsEquivalentTo(new (string?, decimal?)[] { ("Warm", 8_100m), ("Cold", 660m) });
        var stats = await new StatisticsHandler(dbContext, fixture.CurrentUser).HandleAsync(2026, "November", CancellationToken.None);
        await Assert.That(stats.Value.Stats.Single().MonthTotal).IsEqualTo(160m);
    }

    [Test]
    public async Task EntriesWithoutMeterUseTheOnlyActiveOneAndAreRejectedWhenItIsUnclear()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);

        var first = await RecordReadingAsync(dbContext, fixture, 10m, UtcDate(2026, 11, 1));
        var created = await dbContext.Meters.SingleAsync();
        await Assert.That(first.Value.Meter).IsEqualTo(new ConsumptionMeterResponse(created.Id, null, null));

        var second = Meter.Create(fixture.Space, fixture.Resource, "Garden");
        dbContext.Add(second);
        await dbContext.SaveChangesAsync();
        await Assert.That((await RecordReadingAsync(dbContext, fixture, 11m, UtcDate(2026, 11, 2))).Error.Type).IsEqualTo(ErrorType.Validation);

        created.Update(null, null, isArchived: true);
        await dbContext.SaveChangesAsync();
        await Assert.That((await RecordReadingAsync(dbContext, fixture, 5m, UtcDate(2026, 11, 3))).Value.Meter.Id).IsEqualTo(second.Id);
        await Assert.That((await RecordReadingAsync(dbContext, fixture, 12m, UtcDate(2026, 11, 3), created.Id)).Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That((await RecordReadingAsync(dbContext, fixture, 12m, UtcDate(2026, 11, 3), Guid.NewGuid())).Error.Type).IsEqualTo(ErrorType.NotFound);

        // Entries of an archived meter can still be corrected.
        var corrected = await UpdateAsync(dbContext, fixture, first.Value.Id, new UpdateConsumptionRequest(null, 9m, null, null, null));
        await Assert.That(corrected.Value.Value).IsEqualTo(9m);

        second.Update("Garden", null, isArchived: true);
        await dbContext.SaveChangesAsync();
        await Assert.That((await RecordReadingAsync(dbContext, fixture, 6m, UtcDate(2026, 11, 4))).Error.Type).IsEqualTo(ErrorType.Conflict);
    }

    [Test]
    public async Task MovingAnEntryRecalculatesBothMeters()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var warm = Meter.Create(fixture.Space, fixture.Resource, "Warm");
        var cold = Meter.Create(fixture.Space, fixture.Resource, "Cold");
        dbContext.AddRange(warm, cold);
        await dbContext.SaveChangesAsync();
        await RecordReadingAsync(dbContext, fixture, 100m, UtcDate(2026, 11, 1), warm.Id);
        var misplaced = await RecordReadingAsync(dbContext, fixture, 130m, UtcDate(2026, 11, 2), warm.Id);
        var later = await RecordReadingAsync(dbContext, fixture, 150m, UtcDate(2026, 11, 3), warm.Id);
        await RecordReadingAsync(dbContext, fixture, 120m, UtcDate(2026, 11, 1), cold.Id);

        var moved = await UpdateAsync(dbContext, fixture, misplaced.Value.Id, new UpdateConsumptionRequest(null, null, null, null, null, MeterId: cold.Id));

        await Assert.That(moved.Value.CalculatedConsumption).IsEqualTo(10m);
        await Assert.That(moved.Value.Meter.Name).IsEqualTo("Cold");
        await Assert.That((await dbContext.Consumptions.AsNoTracking().SingleAsync(item => item.Id == later.Value.Id)).CalculatedConsumption).IsEqualTo(50m);
    }

    [Test]
    public async Task ImportNeedsAClearMeterAndSavesNothingOtherwise()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var csv = "Date,Resource,Value\n2026-11-01,Electricity,10\n2026-11-02,Electricity,15\n"u8.ToArray();

        var imported = await ImportFileAsync();
        await Assert.That(imported.Value.ImportedCount).IsEqualTo(2);
        await Assert.That(await dbContext.Meters.CountAsync()).IsEqualTo(1);

        dbContext.Add(Meter.Create(fixture.Space, fixture.Resource, "Garden"));
        await dbContext.SaveChangesAsync();
        var rejected = await ImportFileAsync();
        await Assert.That(rejected.Value.ErrorCount).IsEqualTo(2);
        await Assert.That(await dbContext.Consumptions.CountAsync()).IsEqualTo(2);

        async Task<Result<ConsumptionImportResponse>> ImportFileAsync()
        {
            using var stream = new MemoryStream(csv);
            return await new ImportHandler(dbContext, fixture.CurrentUser, MeterClock, NullLogger<ImportHandler>.Instance).HandleAsync(stream, CancellationToken.None);
        }
    }

    [Test]
    public async Task ExportedReadingsOfSeveralMetersCanBeImportedAgain()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var unnamed = Meter.Create(fixture.Space, fixture.Resource);
        var warm = Meter.Create(fixture.Space, fixture.Resource, "Warm", "Bathroom");
        var archived = Meter.Create(fixture.Space, fixture.Resource, "Warm", "Kitchen");
        dbContext.AddRange(unnamed, warm, archived);
        await dbContext.SaveChangesAsync();
        // The same reading on the same day belongs to different meters.
        await ImportAsync(dbContext, fixture.CurrentUser,
            "Date,Resource,Meter,Room,Value\n" +
            "2026-08-01,Electricity,,,10\n2026-08-01,Electricity,warm,bathroom,10\n2026-08-01,Electricity,Warm,Kitchen,10\n" +
            "2026-08-31,Electricity,Warm,Bathroom,25\n");
        archived.Update("Warm", "Kitchen", isArchived: true);
        await dbContext.SaveChangesAsync();

        var export = await new ExportHandler(dbContext, fixture.CurrentUser)
            .MonthAsync(2026, "August", CancellationToken.None);
        var csv = Encoding.UTF8.GetString(export.Value.Content);
        var again = await ImportAsync(dbContext, fixture.CurrentUser, csv);
        await Assert.That(again.Value.SkippedCount).IsEqualTo(4);

        await dbContext.Consumptions.ExecuteDeleteAsync();
        await using var restored = PostgreSqlTestDatabase.CreateDbContext();
        var rejected = await ImportAsync(restored, fixture.CurrentUser, csv);
        await Assert.That(rejected.Value.ErrorSamples.Single().Errors).IsEqualTo("The meter is archived and takes no new entries");

        archived.Update("Warm", "Kitchen", isArchived: false);
        await dbContext.SaveChangesAsync();
        await using var verify = PostgreSqlTestDatabase.CreateDbContext();
        await Assert.That((await ImportAsync(verify, fixture.CurrentUser, csv)).Value.ImportedCount).IsEqualTo(4);
        var saved = await verify.Consumptions.AsNoTracking().Select(item => new { item.MeterId, item.CalculatedConsumption }).ToListAsync();
        await Assert.That(saved.Select(item => (item.MeterId, item.CalculatedConsumption)))
            .IsEquivalentTo([(unnamed.Id, 0m), (warm.Id, 0m), (warm.Id, 15m), (archived.Id, 0m)]);
    }

    [Test]
    public async Task ImportDoesNotCreateUnknownMeters()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);

        var result = await ImportAsync(dbContext, fixture.CurrentUser, "Date,Resource,Meter,Value\n2026-08-01,Electricity,Wram,10\n");

        await Assert.That(result.Value.ErrorSamples.Single().Errors)
            .IsEqualTo("Meter 'Wram' does not exist for resource 'Electricity'; add it to the resource first");
        await Assert.That(await dbContext.Meters.AnyAsync()).IsFalse();
    }

    [Test]
    public async Task ImportTemplateListsTheActiveMeters()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var old = Meter.Create(fixture.Space, fixture.Resource, "Old");
        old.Update("Old", null, isArchived: true);
        dbContext.AddRange(old, Meter.Create(fixture.Space, fixture.Resource, "Warm", "Bathroom"), Meter.Create(fixture.Space, fixture.Resource, "Cold", "Bathroom"));
        await dbContext.SaveChangesAsync();

        var template = await new ImportTemplateHandler(dbContext, fixture.CurrentUser, new MutableTimeProvider(ImportNow))
            .HandleAsync(CancellationToken.None);
        var csv = Encoding.UTF8.GetString(template.Value.Content);

        await Assert.That(csv).Contains("Electricity,kWh,Cold,Bathroom,");
        await Assert.That(csv).Contains("Electricity,kWh,Warm,Bathroom,");
        await Assert.That(csv).DoesNotContain("Old");
        await Assert.That((await ImportAsync(dbContext, fixture.CurrentUser, csv)).Value.ImportedCount).IsEqualTo(2);
    }

    [Test]
    public async Task RejectedImportLeavesNoMeterBehind()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        using var stream = new MemoryStream("Date,Resource,Value\n2026-11-01,Electricity,15\n2026-11-02,Electricity,10\n"u8.ToArray());

        var rejected = await new ImportHandler(dbContext, fixture.CurrentUser, MeterClock, NullLogger<ImportHandler>.Instance).HandleAsync(stream, CancellationToken.None);

        await Assert.That(rejected.Value.ErrorCount).IsEqualTo(1);
        await using var check = PostgreSqlTestDatabase.CreateDbContext();
        await Assert.That(await check.Meters.AnyAsync()).IsFalse();
    }

    [Test]
    public async Task DashboardShowsTheReadingOfTheOnlyMeterUsedInTheYear()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var old = Meter.Create(fixture.Space, fixture.Resource, "Old");
        var current = Meter.Create(fixture.Space, fixture.Resource, "Current");
        dbContext.AddRange(old, current);
        await dbContext.SaveChangesAsync();
        await RecordReadingAsync(dbContext, fixture, 900m, UtcDate(2025, 12, 1), old.Id);
        await RecordReadingAsync(dbContext, fixture, 5m, UtcDate(2026, 1, 1), current.Id);
        var dashboard = new Kijk.Application.Dashboard.Queries.QueriesHandler(dbContext, fixture.CurrentUser);

        await Assert.That((await dashboard.ConsumptionsAsync(2026, CancellationToken.None)).Value.Single().MeterReading).IsEqualTo(5m);

        await RecordReadingAsync(dbContext, fixture, 910m, UtcDate(2026, 2, 1), old.Id);
        var both = await dashboard.ConsumptionsAsync(2026, CancellationToken.None);
        await Assert.That(both.Value.All(item => item.MeterReading is null)).IsTrue();
        await Assert.That(both.Value.Sum(item => item.Value)).IsEqualTo(10m);
    }

    [Test]
    public async Task MissingEntriesListsOverdueActiveMetersOfTheSpace()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var overdue = Meter.Create(fixture.Space, fixture.Resource, "Overdue");
        var recorded = Meter.Create(fixture.Space, fixture.Resource, "Recorded");
        var archived = Meter.Create(fixture.Space, fixture.Resource, "Archived");
        var unused = Meter.Create(fixture.Space, fixture.Resource, "Unused");
        dbContext.AddRange(overdue, recorded, archived, unused);
        await dbContext.SaveChangesAsync();
        await RecordReadingAsync(dbContext, fixture, 5m, UtcDate(2026, 9, 30), overdue.Id);
        await RecordReadingAsync(dbContext, fixture, 5m, UtcDate(2026, 10, 31), recorded.Id);
        await RecordReadingAsync(dbContext, fixture, 5m, UtcDate(2026, 9, 30), archived.Id);
        archived.Update("Archived", null, isArchived: true);
        var otherSpace = Space.Create("Other space");
        var otherResource = new Resource
        {
            Name = "Other electricity",
            Unit = fixture.Resource.Unit,
            Color = "#445566",
            Icon = "zap",
            CreatorType = CreatorType.User,
            Space = otherSpace
        };
        dbContext.AddRange(otherSpace, otherResource, Consumption.Create(
            "Foreign",
            Meter.Create(otherSpace, otherResource),
            UtcDate(2026, 9, 30),
            new ConsumptionReading(5m, ConsumptionValueType.Relative, 5m)));
        await dbContext.SaveChangesAsync();

        var result = await new MissingEntriesHandler(dbContext, fixture.CurrentUser, MeterClock).HandleAsync(CancellationToken.None);

        await Assert.That((result.Value.Year, result.Value.Month)).IsEqualTo((2026, 10));
        await Assert.That(result.Value.Meters.Single()).IsEqualTo(new MissingMeterResponse(overdue.Id, fixture.Resource.Name));
    }

    [Test]
    public async Task DatabaseKeepsMetersInTheirSpaceAndErasingASpaceRemovesThem()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        await RecordReadingAsync(dbContext, fixture, 10m, UtcDate(2026, 11, 1));
        var otherSpace = Space.Create("Other space");
        dbContext.Add(otherSpace);
        await dbContext.SaveChangesAsync();

        var foreign = await Assert.ThrowsAsync<PostgresException>(() =>
            dbContext.Database.ExecuteSqlAsync($"UPDATE consumptions SET space_id = {otherSpace.Id}"));
        await Assert.That(foreign!.SqlState).IsEqualTo(PostgresErrorCodes.ForeignKeyViolation);
        await Assert.ThrowsAsync<PostgresException>(() => dbContext.Database.ExecuteSqlAsync($"DELETE FROM meters"));

        await SpaceDataEraser.EraseAsync(dbContext, fixture.Space.Id, CancellationToken.None);
        await Assert.That(await dbContext.Meters.AnyAsync()).IsFalse();
    }

    private static async Task<Result<ConsumptionResponse>> RecordReadingAsync(AppDbContext dbContext, TestFixture fixture, decimal value, DateTime date, Guid? meterId = null)
    {
        var result = await CreateHandler(dbContext, fixture.CurrentUser, MeterClock).Handler.HandleAsync(
            new RecordReadingsRequest(date, [new MeterReadingRequest(fixture.Resource.Id, value, meterId)]),
            CancellationToken.None);
        return result.IsError ? result.Error : result.Value.Entries.Single();
    }

    private static async Task<Result<ConsumptionResponse>> UpdateAsync(AppDbContext dbContext, TestFixture fixture, Guid id, UpdateConsumptionRequest request)
    {
        var result = await new UpdateHandler(dbContext, fixture.CurrentUser, MeterClock, new UnitsNetConversionService(), NullLogger<UpdateHandler>.Instance)
            .HandleAsync(id, request, CancellationToken.None);
        return result.IsError ? result.Error : result.Value.Entry;
    }
}
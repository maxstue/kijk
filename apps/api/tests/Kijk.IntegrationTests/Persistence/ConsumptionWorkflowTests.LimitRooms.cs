using Kijk.Application.Limits.Create;
using Kijk.Application.Limits.Queries;
using Kijk.Application.Limits.Shared;
using Kijk.Application.Limits.Update;
using Kijk.Application.Meters.Update;
using Kijk.Domain.Entities;
using Kijk.Infrastructure.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;

namespace Kijk.IntegrationTests.Persistence;

// Limits of a room only cover the meters in it.
public partial class ConsumptionWorkflowTests
{
    [Test]
    public async Task RoomLimitsCountOnlyTheMetersOfTheirRoom()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var (warm, cold, kitchen) = await AddRoomMetersAsync(dbContext, fixture);
        await Assert.That((await CreateLimitAsync(dbContext, fixture, "All", 1_000m)).Value.Room).IsNull();
        // The room is found regardless of case and stored as written on the meters.
        var bathroom = await CreateLimitAsync(dbContext, fixture, "Bathroom", 100m, " bathroom ");
        await Assert.That(bathroom.Value.Room).IsEqualTo("Bathroom");

        foreach (var meter in new[] { warm, cold, kitchen })
        {
            await RecordReadingAsync(dbContext, fixture, 0m, UtcDate(2026, 10, 31), meter.Id);
        }

        await RecordReadingAsync(dbContext, fixture, 500m, UtcDate(2026, 11, 30), kitchen.Id);
        await RecordReadingAsync(dbContext, fixture, 60m, UtcDate(2026, 11, 30), warm.Id);
        await Assert.That((await dbContext.Limits.SingleAsync(item => item.Room != null)).LastOccurrence).IsNull();
        await RecordReadingAsync(dbContext, fixture, 40m, UtcDate(2026, 11, 30), cold.Id);

        await using var verify = PostgreSqlTestDatabase.CreateDbContext();
        var limits = (await new QueriesHandler(verify, fixture.CurrentUser, MeterClock)
            .ListAsync(new(Sort: LimitSort.Name), null, null, CancellationToken.None)).Value.Items;
        await Assert.That(limits.Select(item => (item.Name, item.ActualValue, item.IsExceeded)))
            .IsEquivalentTo([("All", 600m, false), ("Bathroom", 100m, true)]);
        await Assert.That(limits.Single(item => item.Room is not null).LastOccurrence).IsNotNull();
        var dashboard = await new Kijk.Application.Dashboard.Queries.QueriesHandler(verify, fixture.CurrentUser).LimitsAsync(2026, 11, CancellationToken.None);
        await Assert.That(dashboard.Value.Select(item => (item.Name, item.ActualValue))).IsEquivalentTo([("All", 600m), ("Bathroom", 100m)]);
    }

    [Test]
    public async Task EveryRoomCanHaveOneLimitPerPeriod()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        await AddRoomMetersAsync(dbContext, fixture);
        await CreateLimitAsync(dbContext, fixture, "All", 1_000m);
        var bathroom = await CreateLimitAsync(dbContext, fixture, "Bathroom", 100m, "Bathroom");

        await Assert.That((await CreateLimitAsync(dbContext, fixture, "Again", 10m)).Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That((await CreateLimitAsync(dbContext, fixture, "Again", 10m, "BATHROOM")).Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That((await CreateLimitAsync(dbContext, fixture, "Typo", 10m, "Batroom")).Error.Type).IsEqualTo(ErrorType.Validation);

        await Assert.That((await UpdateLimitAsync(dbContext, fixture, bathroom.Value.Id, null)).Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That((await UpdateLimitAsync(dbContext, fixture, bathroom.Value.Id, "Kitchen")).Value.Room).IsEqualTo("Kitchen");

        // The index also rejects duplicates of parallel requests.
        dbContext.Add(Limit.Create(new("Duplicate", null, 1m, Period.Month, true), fixture.Resource, fixture.User, fixture.Space));
        await Assert.That(() => dbContext.SaveChangesAsync()).Throws<DbUpdateException>();
    }

    [Test]
    public async Task LimitsFollowARenamedRoomOnceItsLastMeterMoved()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var (warm, cold, _) = await AddRoomMetersAsync(dbContext, fixture);
        var id = (await CreateLimitAsync(dbContext, fixture, "Bathroom", 100m, "Bathroom")).Value.Id;

        await MoveMeterAsync(dbContext, fixture, warm, "Spa");
        await Assert.That((await dbContext.Limits.SingleAsync(item => item.Id == id)).Room).IsEqualTo("Bathroom");
        await MoveMeterAsync(dbContext, fixture, cold, "Spa");
        await Assert.That((await dbContext.Limits.SingleAsync(item => item.Id == id)).Room).IsEqualTo("Spa");

        // The kitchen keeps its own limit.
        await CreateLimitAsync(dbContext, fixture, "Kitchen", 50m, "Kitchen");
        await MoveMeterAsync(dbContext, fixture, warm, "Kitchen");
        await MoveMeterAsync(dbContext, fixture, cold, "Kitchen");
        await Assert.That(await dbContext.Limits.AsNoTracking().Select(item => item.Room!).ToListAsync()).IsEquivalentTo(["Spa", "Kitchen"]);
        // A limit whose room has no meter left can still be changed.
        await Assert.That((await UpdateLimitAsync(dbContext, fixture, id, "Spa")).IsSuccess).IsTrue();
    }

    [Test]
    public async Task MovingAMeterRecordsWhenTheLimitOfItsNewRoomIsReached()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var (warm, cold, _) = await AddRoomMetersAsync(dbContext, fixture);
        await RecordReadingAsync(dbContext, fixture, 0m, UtcDate(2026, 10, 31), warm.Id);
        await RecordReadingAsync(dbContext, fixture, 120m, UtcDate(2026, 11, 30), warm.Id);
        await CreateLimitAsync(dbContext, fixture, "Kitchen", 100m, "Kitchen");
        await CreateLimitAsync(dbContext, fixture, "Bathroom", 200m, "Bathroom");

        await MoveMeterAsync(dbContext, fixture, warm, "Kitchen");
        await MoveMeterAsync(dbContext, fixture, cold, "Spa");

        var limits = await dbContext.Limits.AsNoTracking().ToDictionaryAsync(item => item.Name, item => item.LastOccurrence);
        await Assert.That(limits["Kitchen"]).IsEqualTo(MeterClock.UtcNow.UtcDateTime);
        await Assert.That(limits["Bathroom"]).IsNull();
    }

    private static Task<Result<Kijk.Application.Meters.Shared.MeterResponse>> MoveMeterAsync(AppDbContext dbContext, TestFixture fixture, Meter meter, string room) =>
        new Kijk.Application.Meters.Update.UpdateHandler(
                dbContext, fixture.CurrentUser, MeterClock, NullLogger<Kijk.Application.Meters.Update.UpdateHandler>.Instance)
            .HandleAsync(meter.Id, new UpdateMeterRequest(meter.Name, room, false), CancellationToken.None);

    private static async Task<(Meter Warm, Meter Cold, Meter Kitchen)> AddRoomMetersAsync(AppDbContext dbContext, TestFixture fixture)
    {
        var warm = Meter.Create(fixture.Space, fixture.Resource, "Warm", "Bathroom");
        var cold = Meter.Create(fixture.Space, fixture.Resource, "Cold", "Bathroom");
        var kitchen = Meter.Create(fixture.Space, fixture.Resource, "Sink", "Kitchen");
        dbContext.AddRange(warm, cold, kitchen);
        await dbContext.SaveChangesAsync();
        return (warm, cold, kitchen);
    }

    private static Task<Result<LimitResponse>> CreateLimitAsync(AppDbContext dbContext, TestFixture fixture, string name, decimal limit, string? room = null) =>
        new CreateHandler(dbContext, fixture.CurrentUser, MeterClock, NullLogger<CreateHandler>.Instance)
            .HandleAsync(new CreateLimitRequest(name, null, limit, Period.Month, true, fixture.Resource.Id, room), CancellationToken.None);

    private static Task<Result<LimitResponse>> UpdateLimitAsync(AppDbContext dbContext, TestFixture fixture, Guid id, string? room) =>
        new Kijk.Application.Limits.Update.UpdateHandler(dbContext, fixture.CurrentUser, MeterClock)
            .HandleAsync(id, new UpdateLimitRequest("Updated", null, 100m, Period.Month, true, room), CancellationToken.None);
}
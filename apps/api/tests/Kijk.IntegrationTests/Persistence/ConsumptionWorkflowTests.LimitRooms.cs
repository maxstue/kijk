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
using TUnit.Assertions.Enums;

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
        // The room is found regardless of case and stored as written on the meters.
        var created = await CreateLimitAsync(dbContext, fixture, 1_000m, new RoomLimitRequest(" bathroom ", 100m));
        await Assert.That(created.Value.Rooms.Single().Room).IsEqualTo("Bathroom");

        foreach (var meter in new[] { warm, cold, kitchen })
        {
            await RecordReadingAsync(dbContext, fixture, 0m, UtcDate(2026, 10, 31), meter.Id);
        }

        await RecordReadingAsync(dbContext, fixture, 500m, UtcDate(2026, 11, 30), kitchen.Id);
        await RecordReadingAsync(dbContext, fixture, 60m, UtcDate(2026, 11, 30), warm.Id);
        await Assert.That((await dbContext.Limits.SingleAsync(item => item.Room != null)).LastOccurrence).IsNull();
        await RecordReadingAsync(dbContext, fixture, 40m, UtcDate(2026, 11, 30), cold.Id);

        await using var verify = PostgreSqlTestDatabase.CreateDbContext();
        var queries = new QueriesHandler(verify, fixture.CurrentUser, MeterClock);
        var limit = (await queries.ListAsync(new(), null, null, CancellationToken.None)).Value.Items.Single();
        await Assert.That((limit.ActualValue, limit.IsExceeded, limit.LastOccurrence)).IsEqualTo((600m, false, null));
        var room = limit.Rooms.Single();
        await Assert.That((room.Room, room.Limit, room.ActualValue, room.IsExceeded)).IsEqualTo(("Bathroom", 100m, 100m, true));
        await Assert.That(room.LastOccurrence).IsNotNull();
        await Assert.That((await queries.DetailsAsync(limit.Id, CancellationToken.None)).Value.Rooms.Single().Room).IsEqualTo("Bathroom");
        var dashboard = await new Kijk.Application.Dashboard.Queries.QueriesHandler(verify, fixture.CurrentUser).LimitsAsync(2026, 11, CancellationToken.None);
        await Assert.That(dashboard.Value.Select(item => (item.Name, item.ActualValue))).IsEquivalentTo([("Water · Bathroom", 100m)]);
    }

    [Test]
    public async Task DashboardShowsEveryReachedLimitAndFillsUpWithTheClosestOnes()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var (_, _, kitchen) = await AddRoomMetersAsync(dbContext, fixture);
        await RecordReadingAsync(dbContext, fixture, 0m, UtcDate(2026, 9, 30), kitchen.Id);
        await RecordReadingAsync(dbContext, fixture, 10m, UtcDate(2026, 10, 31), kitchen.Id);
        await RecordReadingAsync(dbContext, fixture, 100m, UtcDate(2026, 11, 30), kitchen.Id);
        await AddLimitsAsync((Period.Month, null, 100m), (Period.Quarter, null, 100m), (Period.Year, null, 50m));

        await Assert.That(await GetLimitsAsync(11)).IsEquivalentTo(
            [("Water", Period.Year, 100m), ("Water", Period.Quarter, 100m), ("Water", Period.Month, 90m)], CollectionOrdering.Matching);
        // October itself is far from its limit.
        await Assert.That(await GetLimitsAsync(10)).IsEquivalentTo(
            [("Water", Period.Year, 100m), ("Water", Period.Quarter, 100m)], CollectionOrdering.Matching);

        // More than three limits are only shown when they are reached, so the month is left out.
        await AddLimitsAsync((Period.Quarter, "Kitchen", 25m), (Period.Year, "Kitchen", 20m));
        await Assert.That(await GetLimitsAsync(11)).IsEquivalentTo(
            [("Water · Kitchen", Period.Year, 100m), ("Water · Kitchen", Period.Quarter, 100m), ("Water", Period.Year, 100m), ("Water", Period.Quarter, 100m)],
            CollectionOrdering.Matching);

        async Task AddLimitsAsync(params (Period Period, string? Room, decimal Threshold)[] limits)
        {
            dbContext.AddRange(limits.Select(item => Limit.Create(
                new("Water", null, item.Threshold, item.Period, true, item.Room), fixture.Resource, fixture.User, fixture.Space)));
            await dbContext.SaveChangesAsync();
        }

        async Task<List<(string, Period, decimal)>> GetLimitsAsync(int month)
        {
            var handler = new Kijk.Application.Dashboard.Queries.QueriesHandler(dbContext, fixture.CurrentUser);
            var limits = await handler.LimitsAsync(2026, month, CancellationToken.None);
            return limits.Value.Select(item => (item.Name, item.Period, item.ActualValue)).ToList();
        }
    }

    [Test]
    public async Task ALimitIsSavedTogetherWithTheLimitsOfItsRooms()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        await AddRoomMetersAsync(dbContext, fixture);
        await Assert.That((await CreateLimitAsync(dbContext, fixture, 100m, new RoomLimitRequest("Batroom", 10m))).Error.Type).IsEqualTo(ErrorType.Validation);
        var id = (await CreateLimitAsync(dbContext, fixture, 100m, new("Bathroom", 60m), new("Kitchen", 40m))).Value.Id;
        await Assert.That((await CreateLimitAsync(dbContext, fixture, 10m)).Error.Type).IsEqualTo(ErrorType.Conflict);
        var bathroomId = (await dbContext.Limits.SingleAsync(item => item.Room == "Bathroom")).Id;

        // Changes one room, removes the other and moves both limits to the new period.
        var updated = await UpdateLimitAsync(dbContext, fixture, id, 1_200m, Period.Year, new RoomLimitRequest("BATHROOM", 700m));
        await Assert.That(updated.Value.Rooms.Select(item => (item.Room, item.Limit))).IsEquivalentTo([("Bathroom", 700m)]);
        await using (var verify = PostgreSqlTestDatabase.CreateDbContext())
        {
            var saved = await verify.Limits.OrderBy(item => item.Threshold).ToListAsync();
            await Assert.That(saved.Select(item => (item.Id, item.Name, item.Period, item.Threshold)))
                .IsEquivalentTo([(bathroomId, "Updated", Period.Year, 700m), (id, "Updated", Period.Year, 1_200m)]);
        }

        // Adds a room; the limits of rooms are only available through the limit they belong to.
        await Assert.That((await UpdateLimitAsync(dbContext, fixture, id, 1_200m, Period.Year, new("Bathroom", 700m), new("Kitchen", 500m))).Value.Rooms.Count).IsEqualTo(2);
        await Assert.That((await UpdateLimitAsync(dbContext, fixture, bathroomId, 1m, Period.Year)).Error.Type).IsEqualTo(ErrorType.NotFound);
        var monthly = (await CreateLimitAsync(dbContext, fixture, 100m, new RoomLimitRequest("Kitchen", 50m))).Value.Id;
        await Assert.That((await UpdateLimitAsync(dbContext, fixture, monthly, 100m, Period.Year)).Error.Type).IsEqualTo(ErrorType.Conflict);

        // Deleting keeps the limits of the other period.
        var delete = new Kijk.Application.Limits.Delete.DeleteHandler(dbContext, fixture.CurrentUser);
        await Assert.That((await delete.HandleAsync(bathroomId, CancellationToken.None)).IsError).IsTrue();
        await Assert.That((await delete.HandleAsync(id, CancellationToken.None)).IsSuccess).IsTrue();
        await Assert.That(await dbContext.Limits.AsNoTracking().Select(item => item.Period).ToListAsync()).IsEquivalentTo([Period.Month, Period.Month]);

        // The index also rejects duplicates of parallel requests.
        dbContext.Add(Limit.Create(new("Duplicate", null, 1m, Period.Month, true), fixture.Resource, fixture.User, fixture.Space));
        await Assert.That(() => dbContext.SaveChangesAsync()).Throws<DbUpdateException>();
    }

    [Test]
    public async Task ChangingALimitRecordsOnlyRoomsThatBecomeReached()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var (warm, _, _) = await AddRoomMetersAsync(dbContext, fixture);
        var month = MeterClock.UtcNow;
        await RecordReadingAsync(dbContext, fixture, 0m, UtcDate(month.Year, month.Month, 1).AddDays(-1), warm.Id);
        await RecordReadingAsync(dbContext, fixture, 50m, UtcDate(month.Year, month.Month, 1), warm.Id);
        var id = (await CreateLimitAsync(dbContext, fixture, 100m, new("Bathroom", 80m), new("Kitchen", 20m))).Value.Id;

        var updated = await UpdateLimitAsync(dbContext, fixture, id, 100m, Period.Month, new("Bathroom", 40m), new("Kitchen", 20m));

        await Assert.That(updated.Value.LastOccurrence).IsNull();
        await Assert.That(updated.Value.Rooms.Select(item => (item.Room, item.LastOccurrence is not null)))
            .IsEquivalentTo([("Bathroom", true), ("Kitchen", false)]);

        // New limits can be reached from the start as well.
        await UpdateLimitAsync(dbContext, fixture, id, 100m, Period.Month);
        var added = await UpdateLimitAsync(dbContext, fixture, id, 100m, Period.Month, new RoomLimitRequest("Bathroom", 40m));
        await Assert.That(added.Value.Rooms.Single().LastOccurrence).IsNotNull();
        await dbContext.Limits.ExecuteDeleteAsync();
        dbContext.ChangeTracker.Clear();
        await Assert.That((await CreateLimitAsync(dbContext, fixture, 40m)).Value.LastOccurrence).IsNotNull();
    }

    [Test]
    public async Task RoomLimitsMustBeUniqueAndPositive()
    {
        var validator = new CreateLimitValidator();
        bool IsValid(params RoomLimitRequest[] rooms) => validator.Validate(
            new CreateLimitRequest("Water", null, 10m, Period.Month, true, Guid.CreateVersion7(), rooms)).IsValid;

        await Assert.That(IsValid(new("Bathroom", 1m), new("Kitchen", 1m))).IsTrue();
        await Assert.That(IsValid(new("Bathroom", 1m), new(" bathroom", 1m))).IsFalse();
        await Assert.That(IsValid(new RoomLimitRequest("Bathroom", 0m))).IsFalse();
        await Assert.That(IsValid(new RoomLimitRequest(" ", 1m))).IsFalse();
        await Assert.That(IsValid((RoomLimitRequest)null!)).IsFalse();
        await Assert.That(IsValid()).IsTrue();
    }

    [Test]
    public async Task LimitsFollowARenamedRoomOnceItsLastMeterMoved()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var (warm, cold, _) = await AddRoomMetersAsync(dbContext, fixture);
        var limitId = (await CreateLimitAsync(dbContext, fixture, 100m, new RoomLimitRequest("Bathroom", 100m))).Value.Id;
        var id = (await dbContext.Limits.SingleAsync(item => item.Room != null)).Id;

        await MoveMeterAsync(dbContext, fixture, warm, "Spa");
        await Assert.That((await dbContext.Limits.SingleAsync(item => item.Id == id)).Room).IsEqualTo("Bathroom");
        await MoveMeterAsync(dbContext, fixture, cold, "Spa");
        await Assert.That((await dbContext.Limits.SingleAsync(item => item.Id == id)).Room).IsEqualTo("Spa");

        // The kitchen keeps its own limit.
        await UpdateLimitAsync(dbContext, fixture, limitId, 100m, Period.Month, new("Spa", 100m), new("Kitchen", 50m));
        await MoveMeterAsync(dbContext, fixture, warm, "Kitchen");
        await MoveMeterAsync(dbContext, fixture, cold, "Kitchen");
        await Assert.That(await dbContext.Limits.AsNoTracking().Where(item => item.Room != null).Select(item => item.Room!).ToListAsync()).IsEquivalentTo(["Spa", "Kitchen"]);
        // A limit whose room has no meter left can still be changed.
        await Assert.That((await UpdateLimitAsync(dbContext, fixture, limitId, 100m, Period.Month, new RoomLimitRequest("Spa", 80m))).IsSuccess).IsTrue();
    }

    [Test]
    public async Task MovingAMeterRecordsWhenTheLimitOfItsNewRoomIsReached()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var fixture = await CreateFixtureAsync(dbContext);
        var (warm, cold, _) = await AddRoomMetersAsync(dbContext, fixture);
        await RecordReadingAsync(dbContext, fixture, 0m, UtcDate(2026, 10, 31), warm.Id);
        await RecordReadingAsync(dbContext, fixture, 120m, UtcDate(2026, 11, 30), warm.Id);
        await CreateLimitAsync(dbContext, fixture, 300m, new("Kitchen", 100m), new("Bathroom", 200m));

        await MoveMeterAsync(dbContext, fixture, warm, "Kitchen");
        await MoveMeterAsync(dbContext, fixture, cold, "Spa");

        var limits = await dbContext.Limits.AsNoTracking().Where(item => item.Room != null).ToDictionaryAsync(item => item.Room!, item => item.LastOccurrence);
        await Assert.That(limits["Kitchen"]).IsEqualTo(MeterClock.UtcNow.UtcDateTime);
        await Assert.That(limits["Spa"]).IsNull();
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

    private static Task<Result<LimitResponse>> CreateLimitAsync(AppDbContext dbContext, TestFixture fixture, decimal limit, params RoomLimitRequest[] rooms) =>
        new CreateHandler(dbContext, fixture.CurrentUser, MeterClock, NullLogger<CreateHandler>.Instance)
            .HandleAsync(new CreateLimitRequest("Water", null, limit, Period.Month, true, fixture.Resource.Id, rooms), CancellationToken.None);

    private static Task<Result<LimitResponse>> UpdateLimitAsync(
        AppDbContext dbContext, TestFixture fixture, Guid id, decimal limit, Period period, params RoomLimitRequest[] rooms) =>
        new Kijk.Application.Limits.Update.UpdateHandler(dbContext, fixture.CurrentUser, MeterClock)
            .HandleAsync(id, new UpdateLimitRequest("Updated", null, limit, period, true, rooms), CancellationToken.None);
}
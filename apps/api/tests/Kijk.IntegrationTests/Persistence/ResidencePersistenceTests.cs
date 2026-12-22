using Kijk.Application.Spaces.Shared;
using Kijk.Domain.Entities;
using Kijk.Domain.ValueObjects;
using Kijk.Infrastructure.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;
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
    public async Task DatabaseRejectsForeignInvalidAndUsedResidences()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        await SeedAsync(dbContext, "Own");
        var foreign = await SeedAsync(dbContext, "Foreign");

        await AssertRejectedAsync(
            $"UPDATE consumptions SET residence_id = '{foreign.ResidenceId}' WHERE space_id <> '{foreign.SpaceId}'", PostgresErrorCodes.ForeignKeyViolation);
        await AssertRejectedAsync("UPDATE residences SET start_date = '2026-02-01', end_date = '2026-01-31'", PostgresErrorCodes.CheckViolation);
        await dbContext.Database.ExecuteSqlRawAsync("UPDATE residences SET name = 'Renamed'");
        await Assert.That(await dbContext.Residences.AsNoTracking().AllAsync(item => item.UpdatedAt != null)).IsTrue();
        // RESTRICT reports its own state since PostgreSQL 18, so only the failure itself counts here.
        await Assert.ThrowsAsync<PostgresException>(() => dbContext.Database.ExecuteSqlRawAsync("DELETE FROM residences"));
        await Assert.That(await dbContext.Residences.CountAsync()).IsEqualTo(2);

        async Task AssertRejectedAsync(string sql, string sqlState)
        {
            var exception = await Assert.ThrowsAsync<PostgresException>(() => dbContext.Database.ExecuteSqlRawAsync(sql));
            await Assert.That(exception!.SqlState).IsEqualTo(sqlState);
        }
    }

    [Test]
    public async Task ErasingASpaceDeletesOnlyItsResidences()
    {
        await using var dbContext = PostgreSqlTestDatabase.CreateDbContext();
        var erased = await SeedAsync(dbContext, "Erased");
        var kept = await SeedAsync(dbContext, "Kept");

        await SpaceDataEraser.EraseAsync(dbContext, erased.SpaceId, CancellationToken.None);

        await Assert.That(await dbContext.Residences.Select(item => item.SpaceId).ToListAsync()).IsEquivalentTo([kept.SpaceId]);
        await Assert.That(await dbContext.Consumptions.Select(item => item.ResidenceId).ToListAsync()).IsEquivalentTo([(Guid?)kept.ResidenceId]);
    }

    private static async Task<Seed> SeedAsync(AppDbContext dbContext, string name)
    {
        var space = Space.Create(name);
        var unit = await dbContext.Units.FirstAsync();
        var resource = new Resource { Name = "Electricity", Unit = unit, Color = "#112233", Icon = "zap", CreatorType = CreatorType.User, Space = space };
        var residence = Residence.Create(space, "Flat", MoveDay).Value;
        var consumption = Consumption.Create(
            "Reading", resource, space, MoveDay.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc), new ConsumptionReading(1m, ConsumptionValueType.Relative, 1m));
        consumption.AssignTo(residence);
        dbContext.Add(consumption);
        await dbContext.SaveChangesAsync();
        return new Seed(space.Id, residence.Id);
    }

    private sealed record Seed(Guid SpaceId, Guid ResidenceId);
}
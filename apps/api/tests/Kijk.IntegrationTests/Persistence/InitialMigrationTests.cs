using Kijk.Domain.Entities;
using Kijk.Infrastructure.Persistence;
using Kijk.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql;

namespace Kijk.IntegrationTests.Persistence;

[NotInParallel]
public class InitialMigrationTests
{
    private static readonly string[] DefaultResourceNames = ["Electricity", "Gas", "Water"];

    private const string NamesQuery = """
        SELECT 'column ' || table_name || '.' || column_name FROM information_schema.columns WHERE table_schema = 'public'
        UNION ALL
        SELECT 'index ' || tablename || '.' || indexname FROM pg_indexes WHERE schemaname = 'public'
        UNION ALL
        SELECT 'constraint ' || conrelid::regclass || '.' || conname FROM pg_constraint c
        JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public'
        """;

    [Before(Class)]
    public static Task StartDatabase() => PostgreSqlTestDatabase.StartAsync();

    [Test]
    public async Task MigratedSchemaMatchesTheModel()
    {
        var migrated = await CreateDatabaseAsync("initial_migration");
        var created = await CreateDatabaseAsync("initial_model");
        await using (var dbContext = CreateDbContext(migrated))
        {
            await dbContext.Database.MigrateAsync();
        }

        await using (var dbContext = CreateDbContext(created))
        {
            await dbContext.Database.EnsureCreatedAsync();
        }

        await using (var dbContext = CreateDbContext(migrated))
        {
            var systemResources = await dbContext.Resources
                .Where(resource => resource.CreatorType == CreatorType.System)
                .Select(resource => resource.Name)
                .ToArrayAsync();
            await Assert.That(systemResources).IsEquivalentTo(DefaultResourceNames);
        }

        var migratedNames = await NamesAsync(migrated);
        var modelNames = await NamesAsync(created);
        // The migration history is EF's own bookkeeping and not part of the model.
        migratedNames.RemoveWhere(name => name.Contains("__EFMigrationsHistory", StringComparison.Ordinal) || name.Contains("ef_migrations_history", StringComparison.Ordinal));

        await Assert.That(migratedNames.Order()).IsEquivalentTo(modelNames.Order());
    }

    [Test]
    public async Task UniqueNameMigrationGivesExistingUsersFreeNumbers()
    {
        var database = await CreateDatabaseAsync("unique_name_migration");
        await using (var dbContext = CreateDbContext(database))
        {
            await dbContext.GetService<IMigrator>().MigrateAsync("20261125191937_AddSpaceInvitations");
        }

        await ExecuteAsync(database, """
            INSERT INTO users (id, auth_id, name, guide_completed_version, guide_completed_steps, ai_enabled)
            SELECT gen_random_uuid(), 'auth-' || n, CASE WHEN n % 2 = 0 THEN 'max' ELSE ' Max ' END, 0, '{}', false
            FROM generate_series(1, 50) AS n;
            INSERT INTO users (id, auth_id, name, guide_completed_version, guide_completed_steps, ai_enabled)
            VALUES (gen_random_uuid(), 'auth-other', 'Moritz', 0, '{}', false);
            """);

        await using (var dbContext = CreateDbContext(database))
        {
            await dbContext.Database.MigrateAsync();
            var users = await dbContext.Users.AsNoTracking().ToListAsync();

            await Assert.That(users.Count).IsEqualTo(51);
            await Assert.That(users.All(user => user.Tag is >= User.MinTag and <= User.MaxTag)).IsTrue();
            await Assert.That(users.Where(user => user.Name != "Moritz").All(user => user.Name is "max" or "Max")).IsTrue();
            await Assert.That(users.Select(user => user.UniqueName.ToUpperInvariant()).Distinct().Count()).IsEqualTo(51);
        }
    }

    [Test]
    public async Task MeterSeriesMigrationKeepsExistingConsumptionsAndLimits()
    {
        var database = await CreateDatabaseAsync("meter_series_migration");
        await using (var dbContext = CreateDbContext(database))
        {
            await dbContext.GetService<IMigrator>().MigrateAsync("20261222152012_AddDataExports");
        }

        // Two spaces share the global water resource; the first one also has its own resource and an edited entry with
        // a meter change. The entry around midnight UTC must stay on its day.
        await ExecuteAsync(database, """
            INSERT INTO users (id, auth_id, name, tag, guide_completed_version, guide_completed_steps, ai_enabled, invitation_emails_enabled)
            VALUES ('aaaaaaaa-0000-4000-8000-000000000001', 'auth-1', 'Max', 1234, 0, '{}', false, true);
            INSERT INTO spaces (id, name, purpose_retention, ai_data_sharing, minimize_data, is_personal)
            VALUES ('bbbbbbbb-0000-4000-8000-000000000001', 'First', 0, 0, false, false),
                   ('bbbbbbbb-0000-4000-8000-000000000002', 'Second', 0, 0, false, false);
            INSERT INTO resources (id, name, unit_id, color, icon, creator_type, space_id, created_at)
            VALUES ('cccccccc-0000-4000-8000-000000000001', 'Pellets', '11111111-1111-4111-8111-111111111111', '#112233', 'zap', 'user',
                    'bbbbbbbb-0000-4000-8000-000000000001', now());
            INSERT INTO consumptions (id, name, value, value_type, starts_new_meter_segment, calculated_consumption, resource_id, date, space_id, updated_at)
            SELECT gen_random_uuid(), 'Entry ' || n, 1000 + n * 10, 'Absolute', n = 6, CASE WHEN n IN (1, 6) THEN 0 ELSE 10 END,
                   '0195624d-9b3b-7a85-84ff-e4b906cfd0df', timestamptz '2025-03-29 00:00:00+00' + n * interval '1 day',
                   'bbbbbbbb-0000-4000-8000-000000000001', CASE WHEN n = 3 THEN timestamptz '2025-05-01 10:00:00+00' END
            FROM generate_series(1, 10) AS n;
            INSERT INTO consumptions (id, name, value, value_type, starts_new_meter_segment, calculated_consumption, resource_id, date, space_id)
            VALUES (gen_random_uuid(), 'Own resource', 7.5, 'Relative', false, 7.5, 'cccccccc-0000-4000-8000-000000000001', '2025-04-01 00:00:00+00', 'bbbbbbbb-0000-4000-8000-000000000001'),
                   (gen_random_uuid(), 'Other space', 99, 'Relative', false, 99, '0195624d-9b3b-7a85-84ff-e4b906cfd0df', '2025-04-01 00:00:00+00', 'bbbbbbbb-0000-4000-8000-000000000002');
            INSERT INTO limits (id, name, threshold, period, active, resource_id, created_by_id, space_id, last_occurrence)
            VALUES (gen_random_uuid(), 'Water limit', 50, 0, true, '0195624d-9b3b-7a85-84ff-e4b906cfd0df', 'aaaaaaaa-0000-4000-8000-000000000001',
                    'bbbbbbbb-0000-4000-8000-000000000001', '2025-04-05 08:00:00+00');
            """);
        const string rows = """
            SELECT string_agg(row, E'\n' ORDER BY row) FROM (
                SELECT (to_jsonb(consumptions) - 'meter_series_id')::text AS row FROM consumptions
                UNION ALL
                SELECT (to_jsonb(limits) - 'residence_id')::text FROM limits) AS data
            """;
        var before = await ScalarAsync(database, rows);

        await using (var dbContext = CreateDbContext(database))
        {
            await dbContext.Database.MigrateAsync();
        }

        await Assert.That(await ScalarAsync(database, rows)).IsEqualTo(before);
        await using (var dbContext = CreateDbContext(database))
        {
            var series = await dbContext.MeterSeries.AsNoTracking().ToListAsync();
            await Assert.That(series.Count).IsEqualTo(3);
            await Assert.That(series.All(item => item is { IsDefault: true, ResidenceId: null, ClosedAt: null, Name: null })).IsTrue();
            await Assert.That(await dbContext.Residences.AnyAsync()).IsFalse();
            await Assert.That(await dbContext.Limits.AllAsync(item => item.ResidenceId == null)).IsTrue();

            var consumptions = await dbContext.Consumptions.AsNoTracking().ToListAsync();
            await Assert.That(consumptions.Count).IsEqualTo(12);
            await Assert.That(consumptions.All(item => series.Any(candidate =>
                candidate.Id == item.MeterSeriesId && candidate.SpaceId == item.SpaceId && candidate.ResourceId == item.ResourceId))).IsTrue();
        }

        // Later changes set the timestamp again.
        await ExecuteAsync(database, "UPDATE consumptions SET description = 'Changed' WHERE name = 'Entry 1'");
        await Assert.That(await ScalarAsync(database, "SELECT (updated_at IS NOT NULL)::text FROM consumptions WHERE name = 'Entry 1'")).IsEqualTo("true");

        await using (var dbContext = CreateDbContext(database))
        {
            await dbContext.GetService<IMigrator>().MigrateAsync("20261222152012_AddDataExports");
        }
        await Assert.That(await ScalarAsync(database, "SELECT count(*)::text FROM consumptions")).IsEqualTo("12");
    }

    private static async Task<string> ScalarAsync(string connectionString, string sql)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        return (string)(await command.ExecuteScalarAsync())!;
    }

    private static async Task<HashSet<string>> NamesAsync(string connectionString)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(NamesQuery, connection);
        await using var reader = await command.ExecuteReaderAsync();
        var names = new HashSet<string>(StringComparer.Ordinal);
        while (await reader.ReadAsync())
        {
            names.Add(reader.GetString(0));
        }

        return names;
    }

    private static async Task<string> CreateDatabaseAsync(string name)
    {
        await ExecuteAsync(PostgreSqlTestDatabase.ConnectionString, $"DROP DATABASE IF EXISTS {name} WITH (FORCE); CREATE DATABASE {name};");
        return new NpgsqlConnectionStringBuilder(PostgreSqlTestDatabase.ConnectionString) { Database = name }.ConnectionString;
    }

    private static AppDbContext CreateDbContext(string connectionString) =>
        new(new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql(connectionString, postgres => postgres.MapEnum<CreatorType>())
            .UseSnakeCaseNamingConvention()
            .Options);

    private static async Task ExecuteAsync(string connectionString, string sql)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }

}
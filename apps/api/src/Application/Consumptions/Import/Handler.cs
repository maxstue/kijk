using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Limits.Shared;
using Kijk.Application.Shared.Csv;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Resources;
using Kijk.Domain.Entities;
using Kijk.Domain.Services;
using Kijk.Domain.ValueObjects;
using Kijk.Shared;
using Microsoft.Extensions.Logging;

namespace Kijk.Application.Consumptions.Import;

/// <summary>
/// Handler for importing consumptions from a CSV file.
/// </summary>
public sealed class ImportHandler(IAppDbContext dbContext, CurrentUser currentUser, TimeProvider timeProvider, ILogger<ImportHandler> logger)
{
    /// <summary>
    /// Imports all rows of a file into the active space, or none when a row is invalid. Rows that match an existing
    /// consumption (same meter, day, value type and value) are skipped, so the same file can be imported again.
    /// </summary>
    /// <param name="content">The file content.</param>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The import result, or a validation error when the file cannot be read.</returns>
    public async Task<Result<ConsumptionImportResponse>> HandleAsync(Stream content, CancellationToken cancellationToken)
    {
        var bytes = await ReadAsync(content, cancellationToken);
        if (bytes is null)
        {
            return Error.Validation($"The file must not be larger than {ConsumptionImportLimits.MaxFileBytes / 1024 / 1024} MB");
        }

        if (bytes.Length == 0)
        {
            return Error.Validation("The file is empty");
        }

        var space = await dbContext.Spaces.FirstOrDefaultAsync(item => item.Id == currentUser.ActiveSpaceId, cancellationToken);
        if (space is null)
        {
            logger.LogWarning("Space with id {SpaceId} not found", currentUser.ActiveSpaceId);
            return Error.NotFound("Space not found");
        }

        var file = ConsumptionCsvReader.Read(bytes);
        if (file.IsError)
        {
            return file.Error;
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var (rows, errors) = await ResolveRowsAsync(file.Value, space, now.Date, cancellationToken);
        if (errors.Count > 0)
        {
            return Rejected(errors);
        }

        var resourceIds = rows.Select(item => item.Meter.ResourceId).Distinct().ToList();
        var existing = await dbContext.Consumptions
            .Include(item => item.Meter)
            .Where(item => item.SpaceId == space.Id && resourceIds.Contains(item.ResourceId))
            .ToListAsync(cancellationToken);

        var before = LimitOccurrence.Capture(existing);
        var known = existing.Select(Key).ToHashSet();
        var imported = new List<(Consumption Consumption, int RowNumber)>();
        foreach (var (row, meter, name) in rows)
        {
            var consumption = Consumption.Create(
                name,
                meter,
                row.Date,
                new ConsumptionReading(row.Value, row.ValueType, CalculatedConsumption: 0m, row.StartsNewMeterSegment),
                row.Description);
            if (!known.Add(Key(consumption)))
            {
                continue;
            }

            if (meter.IsArchived)
            {
                errors.Add(new CsvRowErrorResponse(row.RowNumber, MeterSelection.Archived.Description));
                continue;
            }

            // An explicit creation time keeps the file order for entries on the same day, before and after saving.
            // Steps of one microsecond survive the timestamp precision of PostgreSQL.
            consumption.CreatedAt = now.AddMicroseconds(imported.Count);
            imported.Add((consumption, row.RowNumber));
        }

        foreach (var group in imported.GroupBy(item => item.Consumption.MeterId))
        {
            var timeline = existing.Where(item => item.MeterId == group.Key).Concat(group.Select(item => item.Consumption));
            if (ConsumptionTimelineCalculator.RecalculateUntilInvalid(timeline) is { } invalid)
            {
                // A decreasing existing reading has no row; its date is part of the message, the row is the meter's first.
                var source = group.FirstOrDefault(item => item.Consumption == invalid.Consumption, group.First());
                errors.Add(new CsvRowErrorResponse(source.RowNumber, invalid.Error.Description));
            }
        }

        if (errors.Count > 0)
        {
            return Rejected(errors);
        }

        dbContext.Consumptions.AddRange(imported.Select(item => item.Consumption));
        var reachedLimits = await LimitOccurrence.RecordAsync(
            dbContext,
            space.Id,
            before,
            existing.Concat(imported.Select(item => item.Consumption)).ToList(),
            now,
            cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);

        var skipped = rows.Count - imported.Count;
        if (logger.IsEnabled(LogLevel.Information))
        {
            logger.LogInformation("Imported {ImportedCount} consumptions and skipped {SkippedCount} existing ones", imported.Count, skipped);
        }
        return new ConsumptionImportResponse(imported.Count, skipped, 0, [], reachedLimits);
    }

    /// <summary>
    /// Finds the resource and the meter of every row and checks the values. The first row of a resource without meters
    /// adds an unnamed one, which is only saved together with the imported rows.
    /// </summary>
    private async Task<(List<ResolvedRow> Rows, List<CsvRowErrorResponse> Errors)> ResolveRowsAsync(
        ConsumptionCsvContent file,
        Space space,
        DateTime today,
        CancellationToken cancellationToken)
    {
        var resources = await dbContext.GetUserAvailableResources(currentUser).Include(item => item.Unit).ToListAsync(cancellationToken);
        var meters = await dbContext.Meters.Where(item => item.SpaceId == space.Id).ToListAsync(cancellationToken);
        var rows = new List<ResolvedRow>();
        var errors = file.Errors.ToList();
        foreach (var row in file.Rows)
        {
            var rowErrors = new List<string>();
            var resource = ValueOrError(ResourceMatcher.Match(resources, row.Resource, row.Unit), rowErrors);
            Meter? meter = null;
            if (resource is not null)
            {
                if (row.Meter is null && row.Room is null && !meters.Exists(item => item.ResourceId == resource.Id))
                {
                    meters.Add(MeterSelection.AddUnnamed(dbContext, space, resource));
                }

                meter = ValueOrError(MeterMatcher.Match(meters, resource, row.Meter, row.Room, file.HasMeterColumns), rowErrors);
            }

            var name = row.Name ?? resource?.Name;
            if (name?.Length is < ConsumptionValidationRules.NameMinimumLength or > ConsumptionValidationRules.NameMaximumLength)
            {
                rowErrors.Add($"{ConsumptionCsvColumns.Name} must be between {ConsumptionValidationRules.NameMinimumLength} and {ConsumptionValidationRules.NameMaximumLength} characters long");
            }

            if (row.Date > today)
            {
                rowErrors.Add($"{ConsumptionCsvColumns.Date} must not be in the future");
            }

            if (rowErrors.Count > 0 || meter is null || name is null)
            {
                errors.Add(new CsvRowErrorResponse(row.RowNumber, string.Join("; ", rowErrors)));
                continue;
            }

            rows.Add(new ResolvedRow(row, meter, name));
        }

        return (rows, errors);
    }

    private static T? ValueOrError<T>(Result<T> result, List<string> errors) where T : class
    {
        if (!result.IsError)
        {
            return result.Value;
        }

        errors.Add(result.Error.Description);
        return null;
    }

    private static (Guid MeterId, DateTime Date, ConsumptionValueType ValueType, decimal Value) Key(Consumption consumption) =>
        (consumption.MeterId, consumption.Date, consumption.ValueType, consumption.Value);

    private static ConsumptionImportResponse Rejected(List<CsvRowErrorResponse> errors) =>
        new(0, 0, errors.Count, errors.OrderBy(item => item.RowNumber).Take(ConsumptionImportLimits.ErrorSamples).ToList(), []);

    private static async Task<byte[]?> ReadAsync(Stream content, CancellationToken cancellationToken)
    {
        using var buffer = new MemoryStream();
        var chunk = new byte[81_920];
        int read;
        while ((read = await content.ReadAsync(chunk, cancellationToken)) > 0)
        {
            if (buffer.Length + read > ConsumptionImportLimits.MaxFileBytes)
            {
                return null;
            }

            await buffer.WriteAsync(chunk.AsMemory(0, read), cancellationToken);
        }

        return buffer.ToArray();
    }

    private sealed record ResolvedRow(ConsumptionCsvRow Row, Meter Meter, string Name);
}
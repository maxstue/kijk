using Kijk.Application.Consumptions.Export;
using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Application.Shared.Resources;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.ImportTemplate;

/// <summary>
/// Handler for the CSV template of the consumption import.
/// </summary>
public sealed class ImportTemplateHandler(IAppDbContext dbContext, CurrentUser currentUser, TimeProvider timeProvider)
{
    // The example value rarely fits an existing meter, so the row says that it has to be replaced.
    private const string ExampleDescription = "Example row: replace it with your readings";

    /// <summary>
    /// Creates a template in the export format with one example reading per active meter, or per resource without
    /// meters, so the file shows the exact names and units the import accepts.
    /// </summary>
    /// <param name="cancellationToken">The request cancellation token.</param>
    /// <returns>The CSV template.</returns>
    public async Task<Result<ConsumptionCsvExport>> HandleAsync(CancellationToken cancellationToken)
    {
        var today = timeProvider.GetUtcNow().UtcDateTime.Date;
        var resources = await dbContext.GetUserAvailableResources(currentUser)
            .AsNoTracking()
            .OrderBy(item => item.Name)
            .Select(item => new ConsumptionResourceResponse(item.Id, item.Name, item.Unit.Symbol, item.Color, item.Icon))
            .ToListAsync(cancellationToken);

        var meters = await dbContext.Meters
            .AsNoTracking()
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId)
            .OrderBy(item => item.Room)
            .ThenBy(item => item.Name)
            .ToListAsync(cancellationToken);

        var examples =
            from resource in resources
            join meter in meters on resource.Id equals meter.ResourceId into resourceMeters
            from meter in resourceMeters.DefaultIfEmpty()
            where meter is not { IsArchived: true }
            select new ConsumptionResponse(
                Guid.Empty,
                $"{resource.Name} reading",
                ExampleDescription,
                100m,
                ConsumptionValueType.Absolute,
                false,
                0m,
                resource,
                new ConsumptionMeterResponse(Guid.Empty, meter?.Name, meter?.Room),
                today);

        return new ConsumptionCsvExport(ConsumptionCsvWriter.Write(examples), "consumptions-import-template.csv");
    }
}
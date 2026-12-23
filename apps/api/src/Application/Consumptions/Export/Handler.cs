using Kijk.Application.Consumptions.Shared;
using Kijk.Application.Shared.Persistence;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.Export;

/// <summary>
/// Handles server-side CSV exports for consumptions.
/// </summary>
public sealed class ExportHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    /// <summary>
    /// Exports a single consumption owned by the active space.
    /// </summary>
    /// <param name="id">The consumption identifier.</param>
    /// <param name="cancellationToken">A token used to cancel the operation.</param>
    /// <returns>The CSV file, or a not-found error.</returns>
    public async Task<Result<ConsumptionCsvExport>> HandleAsync(Guid id, CancellationToken cancellationToken)
    {
        var consumption = await dbContext.Consumptions
            .AsNoTracking()
            .Where(item => item.Id == id && item.SpaceId == currentUser.ActiveSpaceId)
            .ToResponse()
            .SingleOrDefaultAsync(cancellationToken);

        if (consumption is null)
        {
            return Error.NotFound("Consumption not found.");
        }

        var fileName = $"consumption-{consumption.Date:yyyy-MM-dd}-{consumption.Id}.csv";
        return new ConsumptionCsvExport(ConsumptionCsvWriter.Write([consumption]), fileName);
    }

    /// <summary>
    /// Exports all consumptions for a month owned by the active space.
    /// </summary>
    /// <param name="year">The four-digit year.</param>
    /// <param name="month">The invariant English month name.</param>
    /// <param name="cancellationToken">A token used to cancel the operation.</param>
    /// <returns>The generated CSV file, or a validation error.</returns>
    public async Task<Result<ConsumptionCsvExport>> MonthAsync(int year, string month, CancellationToken cancellationToken)
    {
        var period = MonthParser.Parse(year, month);
        if (period.IsError)
        {
            return period.Error;
        }

        var start = period.Value.Value;
        var end = start.AddMonths(1);

        var consumptions = await dbContext.Consumptions
            .AsNoTracking()
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId)
            .Where(item => item.Date >= start && item.Date < end)
            .OrderByDescending(item => item.Date)
            // Entries of one day keep their order, which decides the calculation after a meter replacement.
            .ThenBy(item => item.CreatedAt)
            .ThenBy(item => item.Id)
            .ToResponse()
            .ToListAsync(cancellationToken);

        var fileName = $"consumptions-{start:yyyy-MM}.csv";
        return new ConsumptionCsvExport(ConsumptionCsvWriter.Write(consumptions), fileName);
    }
}
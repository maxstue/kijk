using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Domain.Services;

/// <summary>
/// Assigns an existing meter series to a residence. The assignment only adds the information where the series was
/// measured: entries, calculated values and segment starts are never changed or recalculated. It has to be confirmed
/// with the preview the user saw, so a series that changed in the meantime is not assigned unnoticed.
/// </summary>
public static class MeterSeriesAssignment
{
    /// <summary>Describes what an assignment would affect, without changing anything.</summary>
    /// <param name="series">The series.</param>
    /// <param name="residence">The residence.</param>
    /// <param name="entries">All entries of the series.</param>
    /// <returns>The preview to confirm.</returns>
    public static MeterSeriesAssignmentPreview Preview(MeterSeries series, Residence residence, IReadOnlyCollection<Consumption> entries)
    {
        var days = entries.Select(entry => DateOnly.FromDateTime(entry.Date)).ToList();
        return new MeterSeriesAssignmentPreview(
            series.Id,
            series.ResidenceId,
            residence.Id,
            days.Count,
            days.Count == 0 ? null : days.Min(),
            days.Count == 0 ? null : days.Max(),
            days.Count(day => !residence.Contains(day)),
            entries.Sum(entry => entry.CalculatedConsumption));
    }

    /// <summary>Assigns the series after the user confirmed the preview.</summary>
    /// <param name="series">The series.</param>
    /// <param name="residence">A residence of the same space.</param>
    /// <param name="entries">All entries of the series.</param>
    /// <param name="confirmed">The preview the user confirmed.</param>
    /// <returns>A successful result, or the reason why the series cannot be assigned.</returns>
    public static Result<bool> Assign(
        MeterSeries series,
        Residence residence,
        IReadOnlyCollection<Consumption> entries,
        MeterSeriesAssignmentPreview confirmed)
    {
        if (!MeterSeries.IsSame(series.Space, residence.Space, residence.SpaceId))
        {
            return Error.Validation("The residence belongs to another space");
        }

        var current = Preview(series, residence, entries);
        if (current != confirmed)
        {
            return Error.Conflict("The meter series or the residence has changed. Check the preview again");
        }

        if (current.EntriesOutsidePeriod > 0)
        {
            return Error.Validation($"{current.EntriesOutsidePeriod} entries are outside the period of the residence. Correct the period first");
        }

        series.AssignTo(residence);
        return true;
    }
}

/// <summary>What assigning a meter series to a residence affects.</summary>
/// <param name="MeterSeriesId">The series.</param>
/// <param name="CurrentResidenceId">The residence it belongs to now, if any.</param>
/// <param name="ResidenceId">The new residence.</param>
/// <param name="EntryCount">The number of entries that belong to the residence afterwards.</param>
/// <param name="FirstDay">The day of the first entry.</param>
/// <param name="LastDay">The day of the last entry.</param>
/// <param name="EntriesOutsidePeriod">The number of entries outside the period, which block the assignment.</param>
/// <param name="TotalConsumption">The total consumption, which the assignment does not change.</param>
public sealed record MeterSeriesAssignmentPreview(
    Guid MeterSeriesId,
    Guid? CurrentResidenceId,
    Guid ResidenceId,
    int EntryCount,
    DateOnly? FirstDay,
    DateOnly? LastDay,
    int EntriesOutsidePeriod,
    decimal TotalConsumption);
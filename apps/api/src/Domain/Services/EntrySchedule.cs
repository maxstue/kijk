namespace Kijk.Domain.Services;

/// <summary>
/// Decides from the entries of a meter whether its next one is overdue.
/// </summary>
public static class EntrySchedule
{
    /// <summary>
    /// Checks whether the next entry was due by the end of the month before <paramref name="today" />. It is due after
    /// the usual number of months between the entries, so a meter that is read once a year is not overdue every month.
    /// </summary>
    /// <param name="entryDates">The dates of all entries of one meter, in any order.</param>
    /// <param name="today">The current date.</param>
    /// <returns><see langword="true" /> when the entry is overdue; a meter without entries never is.</returns>
    public static bool IsOverdue(IEnumerable<DateTime> entryDates, DateTime today)
    {
        var months = entryDates.Select(ToMonthNumber).Distinct().Order().ToList();
        return months.Count > 0 && ToMonthNumber(today) - months[^1] > GetUsualInterval(months);
    }

    /// <summary>
    /// Median gap, so a forgotten month hardly matters. Of two middle gaps the longer one counts, to rather remind too late
    /// than too often. One month until there are two entries to compare.
    /// </summary>
    private static int GetUsualInterval(List<int> months)
    {
        var gaps = months.Zip(months.Skip(1), (previous, next) => next - previous).Order().ToList();
        return gaps.Count == 0 ? 1 : gaps[gaps.Count / 2];
    }

    private static int ToMonthNumber(DateTime date) => date.Year * 12 + date.Month;
}
using Kijk.Shared;

namespace Kijk.Domain.Services;

/// <summary>
/// The dates of a repeating todo. All of them are counted from the first date, so a todo that starts on the 31st falls on
/// the last day of shorter months and returns to the 31st afterwards.
/// </summary>
/// <param name="Start">The first date.</param>
/// <param name="Interval">The number of units between two dates, at least one.</param>
/// <param name="Unit">The unit of the interval.</param>
public readonly record struct TodoSchedule(DateOnly Start, int Interval, TodoRepeatUnit Unit)
{
    /// <summary>Gets a date of the schedule.</summary>
    /// <param name="index">The position of the date; the first one is zero.</param>
    /// <returns>The date.</returns>
    public DateOnly DateAt(int index) => Unit switch
    {
        TodoRepeatUnit.Day => Start.AddDays(index * Interval),
        TodoRepeatUnit.Week => Start.AddDays(index * Interval * 7),
        TodoRepeatUnit.Month => Start.AddMonths(index * Interval),
        TodoRepeatUnit.Year => Start.AddYears(index * Interval),
        _ => throw new InvalidOperationException($"Unknown repeat unit {Unit}")
    };

    /// <summary>Finds the first date after a day.</summary>
    /// <param name="day">The day; it is not a result itself.</param>
    /// <returns>The position of the date for <see cref="DateAt" />.</returns>
    public int IndexAfter(DateOnly day)
    {
        if (day < Start)
        {
            return 0;
        }

        var elapsed = Unit switch
        {
            TodoRepeatUnit.Day => day.DayNumber - Start.DayNumber,
            TodoRepeatUnit.Week => (day.DayNumber - Start.DayNumber) / 7,
            TodoRepeatUnit.Month => (day.Year - Start.Year) * 12 + day.Month - Start.Month,
            TodoRepeatUnit.Year => day.Year - Start.Year,
            _ => throw new InvalidOperationException($"Unknown repeat unit {Unit}")
        };
        // Within the month or year of the day, its date can still be ahead.
        var index = elapsed / Interval;
        return DateAt(index) > day ? index : index + 1;
    }
}
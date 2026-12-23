using System.Globalization;
using Kijk.Domain.ValueObjects;
using Kijk.Shared;

namespace Kijk.Application.Consumptions.Shared;

/// <summary>Reads the month a request selects by year and English month name.</summary>
public static class MonthParser
{
    /// <summary>Parses the selected month.</summary>
    /// <param name="year">The year, from 2000 to 9998 so that the years next to it are valid dates as well.</param>
    /// <param name="month">The English month name.</param>
    /// <returns>The month, or a validation error.</returns>
    public static Result<MonthYear> Parse(int year, string month)
    {
        if (year is < 2000 or > 9998)
        {
            return Error.Validation($"Year '{year}' is invalid");
        }

        return DateTime.TryParseExact(month, "MMMM", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed)
            ? new MonthYear(new DateTime(year, parsed.Month, 1, 0, 0, 0, DateTimeKind.Utc))
            : Error.Validation($"Month '{month}' is invalid");
    }
}
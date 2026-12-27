using System.Globalization;
using Kijk.Domain.Services;

namespace Kijk.UnitTests.Domain;

public class EntryScheduleTests
{
    private static readonly DateTime Today = new(2026, 12, 27, 0, 0, 0, DateTimeKind.Utc);

    [Test]
    [Arguments("", false, DisplayName = "No entries")]
    [Arguments("2026-10", true, DisplayName = "No entry last month")]
    [Arguments("2026-11", false, DisplayName = "An entry last month")]
    [Arguments("2026-12", false, DisplayName = "Only an entry this month")]
    [Arguments("2026-11,2026-07,2026-08", false, DisplayName = "An entry last month after a gap, unordered")]
    [Arguments("2024-12,2025-12", false, DisplayName = "Yearly before the next entry")]
    [Arguments("2024-11,2025-11", true, DisplayName = "Yearly after the next entry")]
    [Arguments("2026-07,2026-08,2026-10", false, DisplayName = "The longer of two gaps counts")]
    [Arguments("2026-06,2026-08,2026-09,2026-10", true, DisplayName = "Monthly with a forgotten month")]
    public async Task EntryIsOverdueAfterTheUsualInterval(string months, bool expected)
    {
        var dates = months.Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(month => DateTime.ParseExact(month, "yyyy-MM", CultureInfo.InvariantCulture));

        await Assert.That(EntrySchedule.IsOverdue(dates, Today)).IsEqualTo(expected);
    }
}
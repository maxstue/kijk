using Kijk.Application.Consumptions.Shared;

namespace Kijk.UnitTests.Application;

public class MonthParserTests
{
    [Test]
    [Arguments("February")]
    [Arguments("february")]
    public async Task ReadsTheMonthAsUtcDate(string month)
    {
        var result = MonthParser.Parse(2026, month);

        await Assert.That(result.Value.Value).IsEqualTo(new DateTime(2026, 2, 1, 0, 0, 0, DateTimeKind.Utc));
    }

    [Test]
    [Arguments(0, "January")]
    [Arguments(9999, "December")]
    [Arguments(2026, "Februar")]
    public async Task RejectsInvalidPeriods(int year, string month) =>
        await Assert.That(MonthParser.Parse(year, month).IsError).IsTrue();
}
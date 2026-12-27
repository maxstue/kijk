using System.Globalization;
using Kijk.Domain.Entities;
using Kijk.Domain.Services;
using Kijk.Domain.ValueObjects;
using Kijk.Shared;

namespace Kijk.UnitTests.Domain;

public class ConsumptionReferenceTests
{
    private readonly Meter meter = Meter.Create(Space.Create("Test space"), new Resource
    {
        Name = "Electricity",
        Unit = new Unit { Name = "Kilowatt hour", Symbol = "kWh", QuantityKey = "Energy", UnitsNetUnitName = "KilowattHour" },
        Color = "#112233",
        Icon = "zap",
        CreatorType = CreatorType.System
    });

    [Test]
    public async Task PreviousReadingIsTheLatestOneUpToTheDateAcrossYears()
    {
        var timeline = new[] { Reading("2026-02-28", 30m), Reading("2025-12-31", 10m), Amount("2026-01-15", 5m) };

        await Assert.That(ConsumptionReference.FindPreviousReading(timeline, Day("2026-01-14"))).IsEqualTo(new PreviousReading(10m, Day("2025-12-31")));
        await Assert.That(ConsumptionReference.FindPreviousReading(timeline, Day("2026-01-31"))).IsEqualTo(new PreviousReading(15m, Day("2026-01-15")));
        await Assert.That(ConsumptionReference.FindPreviousReading(timeline, Day("2026-02-28"))).IsEqualTo(new PreviousReading(30m, Day("2026-02-28")));
        await Assert.That(ConsumptionReference.FindPreviousReading(timeline, Day("2025-12-30"))).IsNull();
    }

    [Test]
    public async Task AmountsWithoutAReadingAreNoPreviousReading() =>
        await Assert.That(ConsumptionReference.FindPreviousReading([Amount("2026-01-15", 5m)], Day("2026-01-31"))).IsNull();

    [Test]
    public async Task EditedEntryOnlyFollowsTheEntriesCreatedBeforeItOnItsDay()
    {
        var before = Reading("2026-01-31", 10m, createdMinute: 1);
        var edited = Reading("2026-01-31", 20m, createdMinute: 2);
        var after = Reading("2026-01-31", 30m, createdMinute: 3);

        var previous = ConsumptionReference.FindPreviousReading([before, edited, after], Day("2026-01-31"), edited);

        await Assert.That(previous?.Value).IsEqualTo(10m);
    }

    [Test]
    public async Task EditedEntryDoesNotCountTowardsThePreviousReadingAfterItMoves()
    {
        var edited = Amount("2026-02-10", 5m);
        var timeline = new[] { Reading("2026-01-31", 10m), edited, Amount("2026-02-20", 7m) };

        var previous = ConsumptionReference.FindPreviousReading(timeline, Day("2026-02-28"), edited);

        await Assert.That(previous).IsEqualTo(new PreviousReading(17m, Day("2026-02-20")));
    }

    [Test]
    [Arguments("2026-06-01", 31, 310, DisplayName = "One month")]
    [Arguments("2026-08-01", 92, 920, DisplayName = "After skipped months")]
    [Arguments("2026-05-02", 7, 70, DisplayName = "A few days count as a week")]
    public async Task MaximumGrowsWithThePeriodSinceTheLastEntry(string date, int days, int amount)
    {
        // The highest daily consumption is in March: 280 in 28 days.
        var maximum = ConsumptionReference.EstimateMaximum(Monthly(0m, 155m, 280m, 217m, 210m), Day(date));

        await Assert.That(maximum).IsEqualTo(new ExpectedMaximum(amount, days, amount * 2));
    }

    [Test]
    public async Task MaximumNeedsAnEarlierEntryAndThreeEntriesToCompareWith()
    {
        await Assert.That(ConsumptionReference.EstimateMaximum(Monthly(0m, 155m, 280m, 217m), Day("2025-12-01"))).IsNull();
        await Assert.That(ConsumptionReference.EstimateMaximum(Monthly(0m, 155m, 280m), Day("2026-06-01"))).IsNull();
    }

    [Test]
    public async Task EditedEntryIsNotComparedWithItself()
    {
        var timeline = Monthly(0m, 155m, 280m, 217m, 2_100m);

        var maximum = ConsumptionReference.EstimateMaximum(timeline, Day("2026-05-01"), timeline[^1]);

        await Assert.That(maximum).IsEqualTo(new ExpectedMaximum(300m, 30, 600m));
    }

    [Test]
    public async Task PeriodStartsOnAnEarlierDayWhenAReplacementAddedEntriesOnTheSameDay()
    {
        var timeline = Monthly(0m, 155m, 280m, 217m, 210m);
        var edited = timeline[^1];
        var newMeter = Entry("2026-05-01", 0m, ConsumptionValueType.Absolute, 0m, createdMinute: 1);

        var maximum = ConsumptionReference.EstimateMaximum([.. timeline, newMeter], Day("2026-05-01"), edited);

        await Assert.That(maximum?.Days).IsEqualTo(30);
    }

    /// <summary>Entries on the first day of every month from January 2026.</summary>
    private Consumption[] Monthly(params decimal[] amounts) =>
        [.. amounts.Select((amount, index) => Entry($"2026-{index + 1:00}-01", amount, ConsumptionValueType.Relative, amount))];

    private Consumption Reading(string date, decimal value, int createdMinute = 0) =>
        Entry(date, value, ConsumptionValueType.Absolute, 0m, createdMinute);

    private Consumption Amount(string date, decimal value) => Entry(date, value, ConsumptionValueType.Relative, value);

    private Consumption Entry(string date, decimal value, ConsumptionValueType type, decimal calculated, int createdMinute = 0)
    {
        var consumption = Consumption.Create("Electricity", meter, Day(date), new ConsumptionReading(value, type, calculated));
        consumption.Id = Guid.CreateVersion7();
        consumption.CreatedAt = Day(date).AddMinutes(createdMinute);
        return consumption;
    }

    private static DateTime Day(string date) => DateOnly.ParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
}
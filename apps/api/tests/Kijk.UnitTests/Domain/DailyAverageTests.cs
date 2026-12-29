using System.Globalization;
using Kijk.Domain.Entities;
using Kijk.Domain.Services;
using Kijk.Domain.ValueObjects;
using Kijk.Shared;

namespace Kijk.UnitTests.Domain;

public class DailyAverageTests
{
    private static readonly Resource Resource = new()
    {
        Name = "Electricity",
        Unit = new Unit { Name = "Kilowatt hour", Symbol = "kWh", QuantityKey = "Energy", UnitsNetUnitName = "KilowattHour" },
        Color = "#112233",
        Icon = "zap",
        CreatorType = CreatorType.System
    };

    private readonly Meter meter = CreateMeter();

    [Test]
    [Arguments("2026-02-28", 280, DisplayName = "At the end of the month")]
    [Arguments("2026-02-26", 260, DisplayName = "Some days early")]
    public async Task ReadingsOnDifferentDaysStayComparable(string date, int consumption) =>
        await Assert.That(Average([Reading("2026-01-31", 1_000m), Reading(date, 1_000m + consumption)], "2026-02-01")).IsEqualTo(10m);

    [Test]
    public async Task SkippedMonthsCountTowardsTheDays() =>
        await Assert.That(Average([Reading("2025-12-31", 0m), Reading("2026-03-31", 180m)], "2026-03-01")).IsEqualTo(2m);

    [Test]
    public async Task SeveralEntriesOfTheMonthAreAveragedTogether() =>
        await Assert.That(Average([Reading("2026-01-31", 0m), Amount("2026-02-10", 50m), Reading("2026-02-20", 60m)], "2026-02-01")).IsEqualTo(3m);

    [Test]
    public async Task AveragesOfTheMetersAreAddedUp()
    {
        var other = CreateMeter();

        var average = Average(
            [Reading("2026-01-31", 0m), Reading("2026-02-10", 20m), Reading("2026-01-11", 0m, other), Reading("2026-02-10", 30m, other)],
            "2026-02-01");

        await Assert.That(average).IsEqualTo(3m);
    }

    [Test]
    public async Task UnknownPeriodsHaveNoAverage()
    {
        await Assert.That(Average([], "2026-02-01")).IsNull();
        await Assert.That(Average([Reading("2026-02-10", 500m)], "2026-02-01")).IsNull();
        await Assert.That(Average([Amount("2026-02-10", 50m)], "2026-02-01")).IsNull();
        await Assert.That(Average([Amount("2026-01-31", 50m), Reading("2026-02-10", 500m)], "2026-02-01")).IsNull();
        await Assert.That(Average([Reading("2026-01-31", 0m), Reading("2026-03-01", 10m)], "2026-02-01")).IsNull();
    }

    [Test]
    public async Task DaysWithoutAMeterDuringAReplacementDoNotCount()
    {
        var average = Average(
            [Reading("2026-01-31", 100m), Reading("2026-02-10", 120m), Reading("2026-02-20", 5m, startsNewSegment: true), Reading("2026-02-25", 15m)],
            "2026-02-01");

        await Assert.That(average).IsEqualTo(2m);
    }

    [Test]
    public async Task SmallAmountsKeepTheirDifference()
    {
        await Assert.That(Average([Reading("2026-01-31", 0m), Reading("2026-02-28", 0.5m)], "2026-02-01")).IsEqualTo(0.0179m);
        await Assert.That(Average([Reading("2026-01-31", 0m), Reading("2026-02-28", 0.4m)], "2026-02-01")).IsEqualTo(0.0143m);
    }

    [Test]
    public async Task NoConsumptionIsZeroPerDay() =>
        await Assert.That(Average([Reading("2026-01-31", 5m), Reading("2026-02-28", 5m)], "2026-02-01")).IsEqualTo(0m);

    [Test]
    public async Task ChangeComparesTheAveragesOfTwoMonths()
    {
        Consumption[] entries = [Reading("2025-12-31", 0m), Reading("2026-01-31", 279m), Reading("2026-02-28", 531m), Reading("2026-03-31", 531m)];

        await Assert.That(Change(entries, "2026-02-01", "2026-01-01")).IsEqualTo(0m);
        await Assert.That(Change(entries, "2026-03-01", "2026-02-01")).IsEqualTo(-1m);
    }

    [Test]
    public async Task ChangeOfSmallAmountsUsesTheExactAverages()
    {
        Consumption[] entries = [Reading("2026-01-01", 0m), Reading("2026-02-10", 0.0056m), Reading("2026-03-22", 0.012m)];

        await Assert.That(Change(entries, "2026-03-01", "2026-02-01")).IsEqualTo(0.1429m);
    }

    [Test]
    public async Task ChangeIsUnknownWithoutConsumptionToCompareWith()
    {
        await Assert.That(Change([Reading("2026-01-31", 0m), Reading("2026-02-28", 5m)], "2026-02-01", "2026-01-01")).IsNull();
        await Assert.That(Change([Reading("2026-01-01", 0m), Reading("2026-01-31", 5m)], "2026-02-01", "2026-01-01")).IsNull();
        await Assert.That(Change([Reading("2026-01-01", 5m), Reading("2026-01-31", 5m), Reading("2026-02-28", 9m)], "2026-02-01", "2026-01-01"))
            .IsNull();
    }

    [Test]
    public async Task ChangeIsUnknownWhileAMeterIsMissingInOneOfTheMonths()
    {
        var other = CreateMeter();
        Consumption[] entries =
        [
            Reading("2025-12-31", 0m), Reading("2026-01-31", 31m), Reading("2026-02-28", 59m), Reading("2026-03-31", 90m),
            Reading("2025-12-31", 0m, other), Reading("2026-01-31", 31m, other), Reading("2026-03-31", 90m, other)
        ];

        await Assert.That(Change(entries, "2026-02-01", "2026-01-01")).IsNull();
        await Assert.That(Change(entries, "2026-03-01", "2026-02-01")).IsNull();
        await Assert.That(Change(entries, "2026-03-01", "2026-01-01")).IsEqualTo(0m);
    }

    private static decimal? Average(Consumption[] entries, string month) => DailyAverage.Calculate(Recalculate(entries), Day(month));

    private static decimal? Change(Consumption[] entries, string month, string reference) =>
        DailyAverage.CalculateChange(Recalculate(entries), Day(month), Day(reference));

    /// <summary>Calculates the entries like the application does before they are averaged.</summary>
    private static Consumption[] Recalculate(Consumption[] entries)
    {
        foreach (var timeline in entries.GroupBy(item => item.MeterId))
        {
            ConsumptionTimelineCalculator.Recalculate(timeline);
        }

        return entries;
    }

    private Consumption Reading(string date, decimal value, Meter? of = null, bool startsNewSegment = false) =>
        Entry(date, new ConsumptionReading(value, ConsumptionValueType.Absolute, 0m, startsNewSegment), of);

    private Consumption Amount(string date, decimal value) => Entry(date, new ConsumptionReading(value, ConsumptionValueType.Relative, value));

    private Consumption Entry(string date, ConsumptionReading reading, Meter? of = null)
    {
        var consumption = Consumption.Create("Electricity", of ?? meter, Day(date), reading);
        consumption.Id = Guid.CreateVersion7();
        return consumption;
    }

    private static Meter CreateMeter()
    {
        var created = Meter.Create(Space.Create("Test space"), Resource);
        created.Id = Guid.CreateVersion7();
        return created;
    }

    private static DateTime Day(string date) => DateOnly.ParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
}
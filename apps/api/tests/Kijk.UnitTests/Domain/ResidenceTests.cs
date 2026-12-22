using Kijk.Domain.Entities;
using Kijk.Domain.Services;
using Kijk.Domain.ValueObjects;
using Kijk.Shared;

namespace Kijk.UnitTests.Domain;

public class ResidenceTests
{
    private static readonly DateTime Now = new(2026, 10, 1, 12, 0, 0, DateTimeKind.Utc);
    private static readonly DateOnly MoveDay = new(2026, 9, 15);

    private readonly Space _space = Space.Create("Home");

    [Test]
    public async Task PeriodIncludesFirstAndLastDaySoAMoveCanHappenOnOneDay()
    {
        var old = Residence.Create(_space, " Old flat ", new DateOnly(2020, 1, 1), MoveDay).Value;
        var next = Residence.Create(_space, "New flat", MoveDay).Value;

        await Assert.That(old.Name).IsEqualTo("Old flat");
        await Assert.That(old.Contains(MoveDay)).IsTrue();
        await Assert.That(next.Contains(MoveDay)).IsTrue();
        await Assert.That(old.Contains(MoveDay.AddDays(1))).IsFalse();
        await Assert.That(next.Contains(MoveDay.AddDays(-1))).IsFalse();
    }

    [Test]
    public async Task UnknownPeriodDoesNotExcludeAnyDay()
    {
        var residence = Residence.Create(_space, "Unknown", startDate: null).Value;

        await Assert.That(residence.Contains(DateOnly.MinValue)).IsTrue();
        await Assert.That(residence.Contains(DateOnly.MaxValue)).IsTrue();
    }

    [Test]
    public async Task PeriodMustNotEndBeforeItStarts()
    {
        var residence = Residence.Create(_space, "Flat", MoveDay).Value;

        await Assert.That(Residence.Create(_space, "Flat", MoveDay, MoveDay.AddDays(-1)).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(Residence.Create(_space, " ", MoveDay).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(residence.Close(MoveDay.AddDays(-1), Now).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(residence.IsClosed).IsFalse();
        await Assert.That(residence.Close(MoveDay, Now).IsSuccess).IsTrue();
    }

    [Test]
    public async Task ClosingArchivesTheSeriesAndReopeningRestoresOnlyWhatWasOpen()
    {
        var residence = Residence.Create(_space, "Flat", new DateOnly(2020, 1, 1)).Value;
        var open = MeterSeries.Create(_space, CreateResource(), residence: residence).Value;
        var replaced = MeterSeries.Create(_space, CreateResource(), residence: residence).Value;
        replaced.Close(Now);

        residence.Close(MoveDay, Now);

        await Assert.That(open.IsArchived).IsTrue();
        await Assert.That(residence.Close(MoveDay, Now).Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That(replaced.Reopen().Error.Type).IsEqualTo(ErrorType.Conflict);

        await Assert.That(residence.Reopen().IsSuccess).IsTrue();
        await Assert.That(residence.EndDate).IsNull();
        await Assert.That(residence.Reopen().Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That(open.IsArchived).IsFalse();
        await Assert.That(replaced.IsArchived).IsTrue();
        await Assert.That(replaced.Reopen().IsSuccess).IsTrue();
    }

    [Test]
    public async Task ArchivedSeriesTakesOnlyCorrectionsWithinThePeriod()
    {
        var residence = Residence.Create(_space, "Flat", new DateOnly(2020, 1, 1)).Value;
        var series = MeterSeries.Create(_space, CreateResource(), residence: residence).Value;
        await Assert.That(series.CheckEntry(MoveDay, isCorrection: false).IsSuccess).IsTrue();

        residence.Close(MoveDay, Now);

        await Assert.That(series.CheckEntry(MoveDay, isCorrection: false).Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That(series.CheckEntry(MoveDay, isCorrection: true).IsSuccess).IsTrue();
        await Assert.That(series.CheckEntry(MoveDay.AddDays(1), isCorrection: true).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(residence.ChangePeriod(residence.StartDate, MoveDay.AddDays(1)).IsSuccess).IsTrue();
        await Assert.That(series.CheckEntry(MoveDay.AddDays(1), isCorrection: true).IsSuccess).IsTrue();
    }

    [Test]
    public async Task SeriesRejectsForeignPartsAndClosedResidences()
    {
        var other = Space.Create("Other");
        var foreignResidence = Residence.Create(other, "Foreign", null).Value;
        var closed = Residence.Create(_space, "Closed", null).Value;
        closed.Close(null, Now);

        await Assert.That(MeterSeries.Create(other, CreateResource()).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(MeterSeries.Create(_space, CreateResource(), residence: foreignResidence).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(MeterSeries.Create(_space, CreateResource(), residence: closed).Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That(MeterSeries.Create(other, CreateResource(isGlobal: true)).IsSuccess).IsTrue();
    }

    [Test]
    public async Task AssignmentNeedsTheCurrentPreviewAndChangesNoValues()
    {
        var residence = Residence.Create(_space, "Flat", new DateOnly(2026, 1, 1)).Value;
        var series = MeterSeries.Create(_space, CreateResource(), isDefault: true).Value;
        // The stored values are not what a recalculation would produce.
        var first = CreateEntry(series, new DateTime(2025, 12, 31, 0, 0, 0, DateTimeKind.Utc), 100m, 3m);
        var second = CreateEntry(series, new DateTime(2026, 2, 1, 0, 0, 0, DateTimeKind.Utc), 150m, 4m);

        var preview = MeterSeriesAssignment.Preview(series, residence, [first, second]);

        await Assert.That(series.Residence).IsNull();
        await Assert.That(preview.EntryCount).IsEqualTo(2);
        await Assert.That(preview.FirstDay).IsEqualTo(new DateOnly(2025, 12, 31));
        await Assert.That(preview.LastDay).IsEqualTo(new DateOnly(2026, 2, 1));
        await Assert.That(preview.EntriesOutsidePeriod).IsEqualTo(1);
        await Assert.That(preview.TotalConsumption).IsEqualTo(7m);
        await Assert.That(MeterSeriesAssignment.Assign(series, residence, [first, second], preview).Error.Type).IsEqualTo(ErrorType.Validation);

        residence.ChangePeriod(null, null);
        await Assert.That(MeterSeriesAssignment.Assign(series, residence, [first, second], preview).Error.Type).IsEqualTo(ErrorType.Conflict);
        await Assert.That(series.Residence).IsNull();

        var confirmed = MeterSeriesAssignment.Preview(series, residence, [first, second]);
        await Assert.That(MeterSeriesAssignment.Assign(series, residence, [first, second], confirmed).IsSuccess).IsTrue();
        await Assert.That(series.Residence).IsEqualTo(residence);
        await Assert.That(first.CalculatedConsumption).IsEqualTo(3m);
        await Assert.That(second.CalculatedConsumption).IsEqualTo(4m);
    }

    [Test]
    public async Task AssignmentRejectsAResidenceOfAnotherSpace()
    {
        var foreign = Residence.Create(Space.Create("Other"), "Foreign", null).Value;
        var series = MeterSeries.Create(_space, CreateResource()).Value;

        var result = MeterSeriesAssignment.Assign(series, foreign, [], MeterSeriesAssignment.Preview(series, foreign, []));

        await Assert.That(result.Error.Type).IsEqualTo(ErrorType.Validation);
    }

    private static Consumption CreateEntry(MeterSeries series, DateTime date, decimal value, decimal calculated) =>
        Consumption.Create("Reading", series, date, new ConsumptionReading(value, ConsumptionValueType.Absolute, calculated));

    private Resource CreateResource(bool isGlobal = false) => new()
    {
        Name = "Water",
        Unit = null!,
        Color = "#112233",
        Icon = "droplets",
        CreatorType = isGlobal ? CreatorType.System : CreatorType.User,
        Space = isGlobal ? null : _space
    };
}
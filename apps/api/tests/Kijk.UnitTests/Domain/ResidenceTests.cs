using Kijk.Domain.Entities;
using Kijk.Domain.ValueObjects;
using Kijk.Shared;

namespace Kijk.UnitTests.Domain;

public class ResidenceTests
{
    private static readonly DateOnly MoveDay = new(2026, 9, 15);

    private readonly Space _space = CreateSpace("Home");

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
    public async Task InvalidNamesAndPeriodsAreRejected()
    {
        var residence = Residence.Create(_space, "Flat", MoveDay).Value;

        await Assert.That(Residence.Create(_space, " ", MoveDay).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(Residence.Create(_space, "Flat", MoveDay, MoveDay.AddDays(-1)).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(residence.ChangePeriod(MoveDay, MoveDay.AddDays(-1)).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(residence.EndDate).IsNull();
        await Assert.That(residence.ChangePeriod(MoveDay, MoveDay).IsSuccess).IsTrue();
    }

    [Test]
    public async Task ConsumptionTakesOnlyResidencesOfItsSpaceAndDay()
    {
        var unit = new Unit { Name = "Cubic metre", Symbol = "m³", QuantityKey = "volume" };
        var water = new Resource { Name = "Water", Unit = unit, Color = "#112233", Icon = "droplet", CreatorType = CreatorType.User, Space = _space };
        var consumption = Consumption.Create(
            "Water", water, _space, MoveDay.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc), new ConsumptionReading(1m, ConsumptionValueType.Relative, 1m));
        var residence = Residence.Create(_space, "Flat", MoveDay).Value;

        await Assert.That(consumption.AssignTo(Residence.Create(CreateSpace("Other"), "Flat", MoveDay).Value).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(consumption.AssignTo(Residence.Create(_space, "Later", MoveDay.AddDays(1)).Value).Error.Type).IsEqualTo(ErrorType.Validation);
        await Assert.That(consumption.Residence).IsNull();
        await Assert.That(consumption.AssignTo(residence).IsSuccess).IsTrue();
        await Assert.That(consumption.Residence).IsEqualTo(residence);
    }

    // The database assigns ids when saving, so spaces that are compared need one here.
    private static Space CreateSpace(string name)
    {
        var space = Space.Create(name);
        space.Id = Guid.NewGuid();
        return space;
    }
}
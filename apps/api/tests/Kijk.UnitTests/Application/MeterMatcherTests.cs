using Kijk.Application.Consumptions.Import;
using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.UnitTests.Application;

public class MeterMatcherTests
{
    private static readonly Space Home = Space.Create("Home");
    private static readonly Resource Water = new()
    {
        Name = "Water",
        Unit = new Unit { Name = "Liter", Symbol = "L", QuantityKey = "Volume:Liter" },
        Color = "#112233",
        Icon = "droplet",
        CreatorType = CreatorType.User
    };

    private readonly Meter unnamed = Meter.Create(Home, Water);
    private readonly Meter bathroom = Meter.Create(Home, Water, "Warm", "Bathroom");
    private readonly Meter kitchen = Meter.Create(Home, Water, "Warm", "Kitchen");

    [Test]
    public async Task MatchesNameAndRoomIgnoringCase() =>
        await Assert.That(Match([unnamed, bathroom, kitchen], "warm", "KITCHEN").Value).IsSameReferenceAs(kitchen);

    [Test]
    public async Task ReportsMetersThatOnlyDifferInTheRoom() =>
        await Assert.That(Match([bathroom, kitchen], "Warm", null).Error.Description)
            .IsEqualTo("Resource 'Water' has several matching meters; fill in the columns Meter and Room");

    [Test]
    public async Task BlankCellsMeanTheUnnamedMeterOnlyWhenTheFileHasMeterColumns()
    {
        await Assert.That(Match([bathroom, unnamed], null, null).Value).IsSameReferenceAs(unnamed);
        await Assert.That(Match([bathroom, unnamed], null, null, hasMeterColumns: false).IsError).IsTrue();
    }

    [Test]
    public async Task WithoutMeterColumnsTheOnlyActiveMeterIsUsed()
    {
        bathroom.Update("Warm", "Bathroom", isArchived: true);

        await Assert.That(Match([bathroom, kitchen], null, null, hasMeterColumns: false).Value).IsSameReferenceAs(kitchen);
    }

    [Test]
    public async Task ExplainsAMissingMeter() =>
        await Assert.That(Match([bathroom], "Cold", "Bathroom").Error.Description)
            .IsEqualTo("Meter 'Cold' in room 'Bathroom' does not exist for resource 'Water'; add it to the resource first");

    private static Result<Meter> Match(Meter[] meters, string? name, string? room, bool hasMeterColumns = true) =>
        MeterMatcher.Match(
            meters,
            new ConsumptionCsvRow(2, DateTime.UnixEpoch, null, "Water", null, name, room, ConsumptionValueType.Absolute, 1m, false, null),
            hasMeterColumns);
}
using System.Globalization;
using Kijk.Domain.Entities;
using Kijk.Domain.Services;
using Kijk.Shared;

namespace Kijk.UnitTests.Domain;

public class TodoTests
{
    private static readonly Guid Anna = Guid.NewGuid();
    private static readonly Guid Ben = Guid.NewGuid();
    private static readonly Guid Cleo = Guid.NewGuid();
    private static readonly DateOnly Monday = new(2026, 12, 28);

    [Test]
    [Arguments("2026-12-28", 3, TodoRepeatUnit.Day, "2026-12-28", "2026-12-31")]
    [Arguments("2026-12-28", 3, TodoRepeatUnit.Day, "2027-01-02", "2027-01-03", DisplayName = "Between two dates")]
    [Arguments("2026-12-28", 2, TodoRepeatUnit.Week, "2026-12-29", "2027-01-11")]
    [Arguments("2026-12-28", 2, TodoRepeatUnit.Week, "2027-01-11", "2027-01-25", DisplayName = "On a date")]
    [Arguments("2026-12-31", 1, TodoRepeatUnit.Month, "2027-01-31", "2027-02-28", DisplayName = "Last day of a shorter month")]
    [Arguments("2026-12-31", 1, TodoRepeatUnit.Month, "2027-02-28", "2027-03-31", DisplayName = "Back to the 31st")]
    [Arguments("2026-12-31", 1, TodoRepeatUnit.Month, "2027-02-27", "2027-02-28")]
    [Arguments("2026-12-15", 3, TodoRepeatUnit.Month, "2027-03-14", "2027-03-15")]
    [Arguments("2026-12-15", 3, TodoRepeatUnit.Month, "2027-04-20", "2027-06-15")]
    [Arguments("2028-02-29", 1, TodoRepeatUnit.Year, "2028-02-29", "2029-02-28", DisplayName = "Leap day")]
    [Arguments("2028-02-29", 1, TodoRepeatUnit.Year, "2031-03-01", "2032-02-29")]
    [Arguments("2026-12-28", 1, TodoRepeatUnit.Week, "2026-12-01", "2026-12-28", DisplayName = "Before the start")]
    public async Task TheNextDateIsTheFirstOneOfTheScheduleAfterADay(string start, int interval, TodoRepeatUnit unit, string day, string expected)
    {
        var schedule = new TodoSchedule(Date(start), interval, unit);

        await Assert.That(schedule.DateAt(schedule.IndexAfter(Date(day)))).IsEqualTo(Date(expected));
    }

    [Test]
    [Arguments(0, 7, DisplayName = "On time")]
    [Arguments(-2, 7, DisplayName = "Early")]
    [Arguments(2, 7, DisplayName = "Late, but before the next date")]
    [Arguments(7, 14, DisplayName = "On the next date")]
    [Arguments(17, 21, DisplayName = "Missed dates do not pile up")]
    public async Task CompletingKeepsTheRhythm(int completedAfterDays, int nextAfterDays)
    {
        var todo = Weekly(Anna);

        var completion = todo.Complete(Ben, Monday.AddDays(completedAfterDays));

        await Assert.That(todo.DueOn).IsEqualTo(Monday.AddDays(nextAfterDays));
        await Assert.That(completion.DueOn).IsEqualTo(Monday);
        await Assert.That(completion.CompletedById).IsEqualTo(Ben);
        await Assert.That(completion.AssigneeId).IsEqualTo(Anna);
    }

    [Test]
    public async Task MembersTakeTurnsNoMatterWhoCompletes()
    {
        var todo = Weekly(Anna, Ben, Cleo);
        await Assert.That(todo.NextUserId).IsEqualTo(Anna);
        await Assert.That(todo.GetTurn(4)).IsEqualTo(Ben);

        todo.Complete(Cleo, Monday);
        await Assert.That(todo.NextUserId).IsEqualTo(Ben);

        var skipped = todo.Skip(Anna, Monday.AddDays(7));
        await Assert.That(todo.DueOn).IsEqualTo(Monday.AddDays(14));
        await Assert.That(todo.NextUserId).IsEqualTo(Ben);
        await Assert.That(skipped.IsSkipped).IsTrue();

        var completed = todo.Complete(Ben, Monday.AddDays(14));
        todo.Reopen(completed);
        await Assert.That(todo.DueOn).IsEqualTo(Monday.AddDays(14));
        await Assert.That(todo.NextUserId).IsEqualTo(Ben);
    }

    [Test]
    public async Task ASingleDateIsClosedOnceAndCannotBeSkipped()
    {
        var todo = Todo.Create(Guid.NewGuid(), new TodoSettings("Call the plumber", Monday, null, null, []));

        await Assert.That(() => todo.Skip(Anna, Monday)).Throws<InvalidOperationException>();
        var completion = todo.Complete(Anna, Monday);
        await Assert.That(todo.DueOn).IsNull();
        await Assert.That(todo.NextUserId).IsNull();
        await Assert.That(() => todo.Complete(Anna, Monday)).Throws<InvalidOperationException>();

        todo.Reopen(completion);
        await Assert.That(todo.DueOn).IsEqualTo(Monday);
    }

    [Test]
    public async Task RenamingKeepsTheFirstDateAndTheTurn()
    {
        var endOfMonth = new DateOnly(2027, 1, 31);
        var settings = new TodoSettings("Read meters", endOfMonth, 1, TodoRepeatUnit.Month, [Anna, Ben]);
        var todo = Todo.Create(Guid.NewGuid(), settings);
        todo.Complete(Anna, endOfMonth);

        todo.Update(settings with { Name = "Read all meters", DueOn = todo.DueOn!.Value, AssigneeIds = [Cleo, Ben, Anna] });
        await Assert.That(todo.StartsOn).IsEqualTo(endOfMonth);
        await Assert.That(todo.NextUserId).IsEqualTo(Ben);
        await Assert.That(todo.GetTurn(1)).IsEqualTo(Anna);

        todo.Update(settings with { DueOn = new DateOnly(2027, 3, 5), AssigneeIds = [Cleo] });
        await Assert.That(todo.StartsOn).IsEqualTo(new DateOnly(2027, 3, 5));
        await Assert.That(todo.NextUserId).IsEqualTo(Cleo);
    }

    [Test]
    public async Task WhoLeavesPassesTheTurnOn()
    {
        var todo = Weekly(Anna, Ben, Cleo);
        todo.Complete(Anna, Monday);

        todo.RemoveAssignee(Ben);
        await Assert.That(todo.NextUserId).IsEqualTo(Cleo);
        todo.RemoveAssignee(Anna);
        await Assert.That(todo.NextUserId).IsEqualTo(Cleo);
        todo.RemoveAssignee(Cleo);
        await Assert.That(todo.NextUserId).IsNull();
    }

    [Test]
    public async Task WhoIsNoLongerAssignedPassesTheTurnOn()
    {
        var todo = Weekly(Anna, Ben, Cleo);
        todo.Complete(Anna, Monday);

        todo.Update(new TodoSettings("Clean bathroom", todo.DueOn!.Value, 1, TodoRepeatUnit.Week, [Anna, Cleo]));

        await Assert.That(todo.NextUserId).IsEqualTo(Cleo);
    }

    [Test]
    public async Task ReopeningKeepsTheTurnWhenThePersonHasLeft()
    {
        var todo = Weekly(Anna, Ben, Cleo);
        todo.Complete(Anna, Monday);
        var completion = todo.Complete(Ben, Monday.AddDays(7));
        todo.RemoveAssignee(Ben);

        todo.Reopen(completion);

        await Assert.That(todo.DueOn).IsEqualTo(Monday.AddDays(7));
        await Assert.That(todo.NextUserId).IsEqualTo(Cleo);
    }

    private static Todo Weekly(params Guid[] assigneeIds) =>
        Todo.Create(Guid.NewGuid(), new TodoSettings("Clean bathroom", Monday, 1, TodoRepeatUnit.Week, assigneeIds));

    private static DateOnly Date(string value) => DateOnly.ParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture);
}
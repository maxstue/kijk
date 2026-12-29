using Kijk.Shared;

namespace Kijk.Application.Todos.Shared;

/// <summary>
/// Checks the current day that the client sends, because Kijk does not know the time zones of its users. Around the
/// world it differs from the UTC day by one at most.
/// </summary>
internal static class ClientToday
{
    public static Error? Validate(DateOnly today, TimeProvider timeProvider)
    {
        var utcToday = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);
        return Math.Abs(today.DayNumber - utcToday.DayNumber) <= 1 ? null : Error.Validation("The current day is not valid");
    }
}
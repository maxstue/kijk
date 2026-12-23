namespace Kijk.Application.Meters.Update;

/// <summary>The new state of a meter.</summary>
/// <param name="Name">The meter name, or <see langword="null" /> when the resource needs no distinction.</param>
/// <param name="Room">The room that groups meters, if any.</param>
/// <param name="IsArchived">Whether the meter takes no new entries.</param>
public record UpdateMeterRequest(string? Name, string? Room, bool IsArchived);
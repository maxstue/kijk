namespace Kijk.Application.Meters.Shared;

/// <summary>A meter that measures one resource in the space.</summary>
/// <param name="Id">The meter id.</param>
/// <param name="ResourceId">The measured resource.</param>
/// <param name="Name">The meter name, or <see langword="null" /> for the meter that was created with the first entry.</param>
/// <param name="Room">The room that groups meters, if any.</param>
/// <param name="IsArchived">Whether the meter takes no new entries.</param>
public record MeterResponse(Guid Id, Guid ResourceId, string? Name, string? Room, bool IsArchived);
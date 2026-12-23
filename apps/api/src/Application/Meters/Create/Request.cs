namespace Kijk.Application.Meters.Create;

/// <summary>The data of a new meter.</summary>
/// <param name="ResourceId">The measured resource.</param>
/// <param name="Name">The meter name.</param>
/// <param name="Room">The room that groups meters, if any.</param>
public record CreateMeterRequest(Guid ResourceId, string Name, string? Room);
namespace Kijk.Application.Costs.Shared;

/// <summary>The values of a cost that can be entered and changed.</summary>
public interface ICostValues
{
    /// <summary>Gets a day in the first month.</summary>
    DateOnly FirstMonth { get; }

    /// <summary>Gets a day in the last month.</summary>
    DateOnly LastMonth { get; }

    /// <summary>Gets the paid amount in EUR.</summary>
    decimal Amount { get; }

    /// <summary>Gets an optional note.</summary>
    string? Note { get; }
}
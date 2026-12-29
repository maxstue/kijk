namespace Kijk.Application.Consumptions.Statistics;

/// <summary>Consumption statistics of the active space.</summary>
/// <param name="Stats">One entry per resource.</param>
public record GetStatsConsumptionsResponseWrapper(IList<ConsumptionStatsResponse> Stats);

/// <summary>Consumption of one resource in the selected month and its change from the months to compare it with.</summary>
/// <param name="Resource">The resource.</param>
/// <param name="MonthTotal">Total of the selected month.</param>
/// <param name="DailyAverage">Average consumption per day since the entries before the selected month, or <see langword="null" /> when that period is unknown.</param>
/// <param name="PreviousMonthChange">Relative change of the daily average from the month before, such as 0.05 for 5% more, or <see langword="null" /> when the averages do not cover the same meters or the earlier month has no consumption.</param>
/// <param name="PreviousYearChange">Relative change of the daily average from the same month of the previous year, or <see langword="null" /> when the averages do not cover the same meters or the earlier month has no consumption.</param>
public record ConsumptionStatsResponse(
    ConsumptionStatsResourceResponse Resource,
    decimal MonthTotal,
    decimal? DailyAverage,
    decimal? PreviousMonthChange,
    decimal? PreviousYearChange);

/// <summary>The resource a statistic belongs to.</summary>
/// <param name="Id">The resource id.</param>
/// <param name="Name">The resource name.</param>
/// <param name="Unit">The unit symbol.</param>
/// <param name="Color">The display color.</param>
/// <param name="Icon">The icon name.</param>
public record ConsumptionStatsResourceResponse(Guid Id, string Name, string Unit, string Color, string Icon);
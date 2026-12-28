using Kijk.Application.Limits.Shared;
using Kijk.Application.Shared.Finances;
using Kijk.Application.Shared.Persistence;
using Kijk.Domain.Entities;
using Kijk.Domain.Services;
using Kijk.Domain.ValueObjects;
using Kijk.Shared;

namespace Kijk.Application.Dashboard.Queries;

/// <summary>Reads aggregates shared by every member, without exposing transaction details.</summary>
public sealed class QueriesHandler(IAppDbContext dbContext, CurrentUser currentUser)
{
    private const decimal CloseToLimitPercentage = 80;
    private const int MinimumShownLimits = 3;

    /// <summary>Gets January through December finance totals, separately per currency.</summary>
    /// <param name="year">The calendar year.</param>
    /// <param name="cancellationToken">Request cancellation.</param>
    /// <returns>Monthly shared income, expenses and balance.</returns>
    public async Task<Result<List<FinanceMonth>>> FinancesAsync(int year, CancellationToken cancellationToken)
    {
        if (year is < 2000 or > 9998)
        {
            return Error.Validation("Year is invalid");
        }
        var start = new DateTime(year, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var end = start.AddYears(1);
        var transactions = await dbContext.GetSharedTransactions(currentUser)
            .Where(item => item.BookingDate >= start && item.BookingDate < end)
            .AsNoTracking().ToListAsync(cancellationToken);
        var categories = await dbContext.GetAvailableCategories(currentUser).AsNoTracking().ToListAsync(cancellationToken);
        return transactions.GroupBy(item => item.Currency).SelectMany(currency =>
            Enumerable.Range(1, 12).Select(month =>
            {
                var summary = BudgetCalculator.Calculate(new MonthYear(start.AddMonths(month - 1)), categories, [], currency);
                var income = summary.Income + summary.UncategorizedIncome;
                return new FinanceMonth(month, currency.Key, income, summary.TotalSpent, income - summary.TotalSpent,
                    currency.Any(item => item.BookingDate.Month == month && !item.IsTransfer && item.Status != TransactionStatus.Pending));
            })).ToList();
    }

    /// <summary>Gets the three shared monthly budgets closest to or beyond their limit.</summary>
    /// <param name="year">The selected year.</param>
    /// <param name="month">The selected month.</param>
    /// <param name="cancellationToken">Request cancellation.</param>
    /// <returns>Up to three shared EUR budgets, ordered by utilization.</returns>
    public async Task<Result<List<DashboardBudget>>> BudgetsAsync(int year, int month, CancellationToken cancellationToken)
    {
        if (year is < 2000 or > 9998 || month is < 1 or > 12)
        {
            return Error.Validation("Year or month is invalid");
        }
        var start = new DateTime(year, month, 1, 0, 0, 0, DateTimeKind.Utc);
        var end = start.AddMonths(1);
        var categories = await dbContext.GetAvailableCategories(currentUser).AsNoTracking().ToListAsync(cancellationToken);
        var budgets = await dbContext.GetVisibleBudgets(currentUser)
            .Where(item => item.OwnerId == null && item.ValidFrom <= start)
            .AsNoTracking().ToListAsync(cancellationToken);
        var transactions = await dbContext.GetSharedTransactions(currentUser)
            .Where(item => item.BookingDate >= start && item.BookingDate < end && item.Currency == "EUR")
            .AsNoTracking().ToListAsync(cancellationToken);
        var summary = BudgetCalculator.Calculate(new MonthYear(start), categories, budgets, transactions);
        return summary.Categories
            .Where(item => item.Budget != null)
            .OrderByDescending(item => item.Budget!.Amount == 0 && item.Spent > 0 ? decimal.MaxValue : item.UtilizationPercentage ?? 0)
            .ThenBy(item => item.Category.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(item => item.Budget!.Id)
            .Take(3)
            .Select(item => new DashboardBudget(item.Budget!.Id, item.Category.Name, "EUR", item.Budget.Amount,
                item.Spent, Math.Max(0, item.Remaining ?? 0), Math.Max(0, item.Spent - item.Budget.Amount), item.UtilizationPercentage))
            .ToList();
    }

    /// <summary>Gets monthly consumption aggregates by resource and unit for a calendar year.</summary>
    /// <param name="year">The calendar year.</param>
    /// <param name="cancellationToken">Request cancellation.</param>
    /// <returns>Recorded monthly consumption totals.</returns>
    public async Task<Result<List<ConsumptionMonth>>> ConsumptionsAsync(int year, CancellationToken cancellationToken)
    {
        if (year is < 2000 or > 9998)
        {
            return Error.Validation("Year is invalid");
        }
        var start = new DateTime(year, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var end = start.AddYears(1);
        var activeResources = dbContext.Consumptions
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId && item.Date >= start && item.Date < end)
            .Select(item => item.ResourceId);
        var timeline = await dbContext.Consumptions
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId && item.Date < end && activeResources.Contains(item.ResourceId))
            .Include(item => item.Resource.Unit)
            .AsNoTracking().ToListAsync(cancellationToken);
        return timeline.GroupBy(item => item.ResourceId).SelectMany(resource =>
        {
            var entries = resource.Where(item => item.Date >= start).ToList();
            // Readings of several meters have no common value; meters without an entry in this year do not matter.
            var meterReadings = entries.DistinctBy(item => item.MeterId).Count() == 1
                ? ConsumptionTimelineCalculator.CalculateMeterReadings(resource.Where(item => item.MeterId == entries[0].MeterId))
                : null;
            return entries.GroupBy(item => item.Date.Month).Select(month =>
            {
                var ordered = month.OrderBy(item => item.Date).ThenBy(item => item.CreatedAt).ThenBy(item => item.Id).ToList();
                var last = ordered[^1];
                return new ConsumptionMonth(month.Key, last.ResourceId, last.Resource.Name, last.Resource.Unit.Symbol, last.Resource.Color,
                    month.Sum(item => item.CalculatedConsumption), meterReadings?[last.Id],
                    ordered.Select(item => item.Description).OfType<string>().Distinct().ToList(),
                    DailyAverage.Calculate(resource, start.AddMonths(month.Key - 1)));
            });
        }).ToList();
    }

    /// <summary>Gets today's active limits that are close to or beyond their threshold in the period containing the selected month.</summary>
    /// <param name="year">The selected year.</param>
    /// <param name="month">The selected month.</param>
    /// <param name="cancellationToken">Request cancellation.</param>
    /// <returns>Every reached limit, filled up to three with the closest ones and ordered by utilization over the full calendar period.</returns>
    public async Task<Result<List<DashboardLimit>>> LimitsAsync(int year, int month, CancellationToken cancellationToken)
    {
        if (year is < 2000 or > 9998 || month is < 1 or > 12)
        {
            return Error.Validation("Year or month is invalid");
        }
        var reference = new DateTime(year, month, 1, 0, 0, 0, DateTimeKind.Utc);
        var start = new DateTime(year, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        var end = start.AddYears(1);
        var limits = await dbContext.Limits.Include(item => item.Resource.Unit)
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId && item.Active)
            .AsNoTracking().ToListAsync(cancellationToken);
        var consumptions = await dbContext.Consumptions.Include(item => item.Meter)
            .Where(item => item.SpaceId == currentUser.ActiveSpaceId && item.Date >= start && item.Date < end)
            .AsNoTracking().ToListAsync(cancellationToken);
        return limits
            .Select(limit => (Limit: limit, Value: LimitEvaluation.Evaluate(limit, consumptions, reference)))
            .Where(item => item.Value.IsExceeded || item.Value.UtilizationPercentage >= CloseToLimitPercentage)
            .OrderByDescending(item => item.Limit.Threshold == 0 && item.Value.ActualValue > 0 ? decimal.MaxValue : item.Value.UtilizationPercentage)
            .ThenBy(item => item.Limit.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(item => item.Limit.Id)
            .Where((item, index) => item.Value.IsExceeded || index < MinimumShownLimits)
            .Select(item => ToResponse(item.Limit, item.Value))
            .ToList();
    }

    private static DashboardLimit ToResponse(Limit limit, LimitEvaluation.EvaluatedLimit value)
    {
        // The limits of rooms have the name of the limit they belong to.
        var name = limit.Room is null ? limit.Name : $"{limit.Name} · {limit.Room}";
        return new DashboardLimit(limit.Id, name, limit.Resource.Unit.Symbol, limit.Threshold, value.ActualValue,
            value.RemainingValue, Math.Max(0, value.ActualValue - limit.Threshold),
            limit.Threshold == 0 ? null : value.UtilizationPercentage, limit.Period, value.PeriodStart, value.PeriodEnd);
    }
}

/// <summary>Monthly finance totals; HasData distinguishes a zero result from missing bookings.</summary>
public sealed record FinanceMonth(int Month, string Currency, decimal Income, decimal Expenses, decimal Balance, bool HasData);
/// <summary>Monthly consumption and the final effective meter reading; the reading is null until an absolute baseline exists and when several meters have entries in the year. Descriptions are the distinct ones of the entries in chronological order. DailyAverage is the consumption per day since the entries before the month and null when that period is unknown.</summary>
public sealed record ConsumptionMonth(int Month, Guid ResourceId, string Name, string Unit, string Color, decimal Value, decimal? MeterReading,
    IReadOnlyList<string> Descriptions, decimal? DailyAverage);
/// <summary>A limit evaluated using its current definition; a zero threshold has no percentage.</summary>
public sealed record DashboardLimit(Guid Id, string Name, string Unit, decimal Threshold, decimal ActualValue,
    decimal Remaining, decimal Overrun, decimal? Percentage, Period Period, DateTime PeriodStart, DateTime PeriodEnd);

/// <summary>A shared monthly EUR budget evaluated against shared booked transactions only.</summary>
public sealed record DashboardBudget(Guid Id, string Name, string Currency, decimal Amount, decimal Spent,
    decimal Remaining, decimal Overrun, decimal? Percentage);
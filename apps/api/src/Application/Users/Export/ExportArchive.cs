using Kijk.Domain.Entities;
using Kijk.Shared;

namespace Kijk.Application.Users.Export;

/// <summary>The complete structure of a data export, written to <c>data.json</c>.</summary>
/// <param name="ExportedAt">When the data was collected (UTC).</param>
/// <param name="Account">The user's account and settings.</param>
/// <param name="Spaces">The spaces the user is a member of, with the data they may see there.</param>
public sealed record ExportArchive(DateTime ExportedAt, ExportedUser Account, IReadOnlyList<ExportedSpaceData> Spaces);

/// <summary>The user's account and settings.</summary>
public sealed record ExportedUser(
    Guid Id,
    string Name,
    string UniqueName,
    string? Email,
    string? Image,
    DateTime CreatedAt,
    DateTime? OnboardingCompletedAt,
    AnalyticsConsent? AnalyticsConsent,
    DateTime? AnalyticsConsentUpdatedAt,
    DateTime? SensitiveDataConsentAt,
    bool AiEnabled,
    bool InvitationEmailsEnabled);

/// <summary>A space and the user's own membership. Other members are not part of the export.</summary>
public sealed record ExportedSpace(
    Guid Id,
    string Name,
    string? Description,
    bool IsPersonal,
    string Role,
    bool IsDefault,
    DateTime JoinedAt,
    PurposeRetention PurposeRetention,
    AiDataSharing AiDataSharing,
    bool MinimizeData);

/// <summary>A space with everything the user may see in it.</summary>
public sealed record ExportedSpaceData(
    ExportedSpace Space,
    IReadOnlyList<ExportedUnit> Units,
    IReadOnlyList<ExportedResource> Resources,
    IReadOnlyList<ExportedMeter> Meters,
    IReadOnlyList<ExportedConsumption> Consumptions,
    IReadOnlyList<ExportedCost> Costs,
    IReadOnlyList<ExportedLimit> Limits,
    IReadOnlyList<ExportedTodo> Todos,
    IReadOnlyList<ExportedTodoCompletion> TodoCompletions,
    IReadOnlyList<ExportedCategory> Categories,
    IReadOnlyList<ExportedBudget> Budgets,
    IReadOnlyList<ExportedAccount> Accounts,
    IReadOnlyList<ExportedTransaction> Transactions,
    IReadOnlyList<ExportedCategoryRule> CategoryRules,
    IReadOnlyList<ExportedImport> Imports);

/// <summary>A unit used by a resource of the space.</summary>
public sealed record ExportedUnit(Guid Id, string Name, string Symbol);

/// <summary>A resource of the space or an enabled default resource.</summary>
public sealed record ExportedResource(Guid Id, string Name, string Unit, string Color, string Icon, CreatorType CreatorType);

/// <summary>A meter of a resource.</summary>
public sealed record ExportedMeter(Guid Id, string ResourceName, string? Name, string? Room, bool IsArchived);

/// <summary>A consumption.</summary>
public sealed record ExportedConsumption(
    Guid Id,
    DateTime Date,
    string Name,
    string ResourceName,
    Guid MeterId,
    string? MeterName,
    string? MeterRoom,
    string Unit,
    ConsumptionValueType ValueType,
    decimal Value,
    bool StartsNewMeterSegment,
    decimal CalculatedConsumption,
    string? Description);

/// <summary>The cost of a resource from <paramref name="Start" /> until before <paramref name="End" />, in EUR.</summary>
public sealed record ExportedCost(Guid Id, string ResourceName, DateTime Start, DateTime End, decimal Amount, string? Note);

/// <summary>A consumption limit.</summary>
public sealed record ExportedLimit(
    Guid Id,
    string Name,
    string? Description,
    string ResourceName,
    string? Room,
    string Unit,
    decimal Threshold,
    Period Period,
    bool Active,
    DateTime? LastOccurrence);

/// <summary>A household todo. Of the people who take turns, only the user is part of the export.</summary>
public sealed record ExportedTodo(
    Guid Id,
    string Name,
    DateOnly? DueOn,
    int? RepeatInterval,
    TodoRepeatUnit? RepeatUnit,
    bool AssignedToMe,
    bool IsMyTurn);

/// <summary>A date of a todo that is done or was skipped.</summary>
public sealed record ExportedTodoCompletion(Guid TodoId, string TodoName, DateOnly DueOn, DateOnly CompletedOn, bool IsSkipped, bool CompletedByMe);

/// <summary>A category of the space or a default category.</summary>
public sealed record ExportedCategory(Guid Id, string Name, CategoryKind Kind, string Color, string Icon, CreatorType CreatorType);

/// <summary>A budget version, shared or the user's own private one.</summary>
public sealed record ExportedBudget(Guid Id, string CategoryName, decimal Amount, DateTime ValidFrom, bool Active, Visibility Visibility);

/// <summary>An account, shared or the user's own private one.</summary>
public sealed record ExportedAccount(Guid Id, string Name, AccountKind Kind, string? IbanLast4, Visibility Visibility, DateTime CreatedAt);

/// <summary>A transaction. Its pseudonymous booking and counterparty keys are left out: they mean nothing outside Kijk.</summary>
public sealed record ExportedTransaction(
    Guid Id,
    DateTime BookingDate,
    string? AccountName,
    string? Counterparty,
    string? Purpose,
    decimal Amount,
    string Currency,
    string? CategoryName,
    CategorySource? CategorySource,
    TransactionStatus Status,
    bool IsTransfer);

/// <summary>A category rule. Its matching key is left out because it can be a pseudonymous counterparty key.</summary>
public sealed record ExportedCategoryRule(
    Guid Id,
    string Label,
    CategoryRuleScope Scope,
    string? CategoryName,
    CategoryRuleOrigin Origin,
    int Priority,
    Visibility Visibility);

/// <summary>An entry of the import history, without the uploaded file.</summary>
public sealed record ExportedImport(
    Guid Id,
    string FileName,
    string AccountName,
    ImportJobStatus Status,
    int RowCount,
    int ImportedCount,
    int ErrorCount,
    DateTime CreatedAt,
    DateTime? CompletedAt);
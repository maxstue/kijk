namespace Kijk.Shared;

/// <summary>
/// Represents who was the creator of the object.
/// </summary>
public enum CreatorType
{
    /// <summary>Created and maintained by Kijk.</summary>
    System,
    /// <summary>Created by a user.</summary>
    User
}

/// <summary>
/// Represents a period of time.
/// </summary>
public enum Period
{
    /// <summary>A calendar month.</summary>
    Month,
    /// <summary>A calendar quarter.</summary>
    Quarter,
    /// <summary>A calendar year.</summary>
    Year
}

/// <summary>
/// Represents the user's analytics collection preference.
/// </summary>
public enum AnalyticsConsent
{
    /// <summary>The user allows analytics.</summary>
    Accepted,
    /// <summary>The user does not allow analytics.</summary>
    Declined
}

/// <summary>
/// Represents whether a category groups expenses or income.
/// </summary>
public enum CategoryKind
{
    /// <summary>Spending that counts against a budget.</summary>
    Expense,
    /// <summary>Income that is evaluated separately from budgets.</summary>
    Income
}

/// <summary>
/// Represents how the category of a transaction was assigned.
/// </summary>
public enum CategorySource
{
    /// <summary>Assigned by a category rule.</summary>
    Rule,
    /// <summary>Taken from the most similar categorized transaction.</summary>
    Similarity,
    /// <summary>Suggested by the AI categorization.</summary>
    Ai,
    /// <summary>Set by a user. Automatic categorization never overwrites it.</summary>
    Manual
}

/// <summary>
/// Represents the booking status of a transaction.
/// </summary>
public enum TransactionStatus
{
    /// <summary>The bank has booked the transaction. Only booked transactions count against budgets.</summary>
    Booked,
    /// <summary>The bank has reserved the amount but not booked it yet.</summary>
    Pending
}

/// <summary>
/// Represents the kind of a space account.
/// </summary>
public enum AccountKind
{
    /// <summary>A bank account whose transactions are imported from bank exports.</summary>
    Bank,
    /// <summary>The space's cash account for manually recorded transactions. Imports never change it.</summary>
    Cash
}

/// <summary>
/// Represents the processing state of a CSV import.
/// </summary>
public enum ImportJobStatus
{
    /// <summary>The file is stored and waits for the analysis.</summary>
    Pending,
    /// <summary>The format of the file is being detected.</summary>
    Analyzing,
    /// <summary>The column mapping waits for the user's confirmation.</summary>
    NeedsMapping,
    /// <summary>The whole file is being read into candidates.</summary>
    Reading,
    /// <summary>The candidates wait for the user's review.</summary>
    NeedsReview,
    /// <summary>The candidates were committed as transactions.</summary>
    Done,
    /// <summary>The import failed or expired.</summary>
    Failed,
    /// <summary>The user cancelled the import.</summary>
    Cancelled,
    /// <summary>The AI proposes categories for the candidates that have none.</summary>
    Categorizing
}

/// <summary>
/// Represents where a proposed column mapping came from.
/// </summary>
public enum MappingSource
{
    /// <summary>A confirmed profile of the same file format.</summary>
    Profile,
    /// <summary>A suggestion derived from the column names.</summary>
    Suggestion,
    /// <summary>Detected by the AI from masked value patterns; it never sees the file content.</summary>
    Ai
}

/// <summary>
/// Represents what a category rule matches on.
/// </summary>
public enum CategoryRuleScope
{
    /// <summary>The normalized name of a merchant, for transactions without a counterparty IBAN.</summary>
    Merchant,
    /// <summary>The pseudonymous key of the counterparty IBAN. Used for people and companies alike.</summary>
    Counterparty,
    /// <summary>A word of the purpose text the user chose, e.g. "miete". Contains nothing about the counterparty.</summary>
    Keyword
}

/// <summary>
/// Represents how a category rule was created.
/// </summary>
public enum CategoryRuleOrigin
{
    /// <summary>A user chose to remember a correction.</summary>
    User,
    /// <summary>Kijk learned the rule from corrections.</summary>
    Learned
}

/// <summary>
/// Represents how much of the purpose text a space keeps after an import.
/// </summary>
public enum PurposeRetention
{
    /// <summary>Keeps the cleaned purpose.</summary>
    Keep,
    /// <summary>Keeps only the beginning of the cleaned purpose.</summary>
    Truncate,
    /// <summary>Does not store the purpose.</summary>
    Remove
}

/// <summary>
/// Represents which transaction data a space lets the AI categorization see.
/// </summary>
public enum AiDataSharing
{
    /// <summary>No transaction leaves the server.</summary>
    Off,
    /// <summary>Counterparty and purpose are sent after removing identifiers and the names of private persons.</summary>
    Strict
}

/// <summary>
/// Represents who can see an account or a budget within a shared space.
/// </summary>
public enum Visibility
{
    /// <summary>Every member of the space.</summary>
    Shared,
    /// <summary>Only its owner.</summary>
    Private
}

/// <summary>
/// Represents the state of a user's data export.
/// </summary>
public enum DataExportStatus
{
    /// <summary>Requested and waiting for the background job.</summary>
    Pending,
    /// <summary>The background job collects the data.</summary>
    Running,
    /// <summary>The archive can be downloaded.</summary>
    Ready,
    /// <summary>The archive could not be created; the user can request a new one.</summary>
    Failed
}

/// <summary>
/// Represents the unit in which the repetition of a todo is counted.
/// </summary>
public enum TodoRepeatUnit
{
    /// <summary>Every few days.</summary>
    Day,
    /// <summary>Every few weeks, on the same weekday.</summary>
    Week,
    /// <summary>Every few months, on the same day or the last one of shorter months.</summary>
    Month,
    /// <summary>Every few years, on the same day.</summary>
    Year
}

/// <summary>
/// Represents the state of a todo on a day.
/// </summary>
public enum TodoStatus
{
    /// <summary>The next date, which can be done now.</summary>
    Open,
    /// <summary>The next date, whose day has passed.</summary>
    Overdue,
    /// <summary>An expected later date. It opens once the ones before are done.</summary>
    Planned,
    /// <summary>The todo was done on the day.</summary>
    Done
}
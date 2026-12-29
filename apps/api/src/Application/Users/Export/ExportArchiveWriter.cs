using System.Globalization;
using System.IO.Compression;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using Kijk.Application.Shared.Csv;
using nietras.SeparatedValues;

namespace Kijk.Application.Users.Export;

/// <summary>
/// Packs a data export into a ZIP archive: one CSV per area for spreadsheets, <c>data.json</c> with the complete
/// structure for other software, and a note on what the archive contains.
/// </summary>
public static class ExportArchiveWriter
{
    private const string ReadMe = """
                                  Your Kijk data export

                                  data.json     All exported data with its complete structure.
                                  *.csv         The same data as one table per area, for spreadsheet apps.

                                  The export contains your account and settings, your spaces and everything you can see in them:
                                  shared data and your own private accounts, transactions, budgets and rules.

                                  Not included:
                                  - Private data of other members.
                                  - Uploaded bank files. Kijk deletes them after the import.
                                  - Pseudonymous keys that Kijk derives from bookings and counterparties to recognize duplicates and
                                    apply rules. They are keyed hashes and have no meaning outside Kijk.
                                  """;

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true,
        // The file is never embedded in HTML, so umlauts can stay readable.
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        Converters = { new JsonStringEnumConverter() }
    };

    /// <summary>Writes the archive.</summary>
    /// <param name="archive">The exported data.</param>
    /// <returns>The ZIP file.</returns>
    public static byte[] Write(ExportArchive archive)
    {
        using var output = new MemoryStream();
        using (var zip = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
        {
            Add(zip, "README.txt", Encoding.UTF8.GetBytes(ReadMe));
            Add(zip, "data.json", JsonSerializer.SerializeToUtf8Bytes(archive, JsonOptions));
            Add(zip, "account.csv", Csv([archive.Account],
                ("Name", user => Text(user.Name)),
                ("UniqueName", user => Text(user.UniqueName)),
                ("Email", user => Text(user.Email)),
                ("Image", user => Text(user.Image)),
                ("CreatedAt", user => Time(user.CreatedAt)),
                ("OnboardingCompletedAt", user => Time(user.OnboardingCompletedAt)),
                ("AnalyticsConsent", user => user.AnalyticsConsent?.ToString()),
                ("AnalyticsConsentUpdatedAt", user => Time(user.AnalyticsConsentUpdatedAt)),
                ("SensitiveDataConsentAt", user => Time(user.SensitiveDataConsentAt)),
                ("AiEnabled", user => Flag(user.AiEnabled)),
                ("InvitationEmailsEnabled", user => Flag(user.InvitationEmailsEnabled))));
            Add(zip, "spaces.csv", Csv(archive.Spaces.Select(item => item.Space),
                ("Name", space => Text(space.Name)),
                ("Description", space => Text(space.Description)),
                ("IsPersonal", space => Flag(space.IsPersonal)),
                ("Role", space => space.Role),
                ("IsDefault", space => Flag(space.IsDefault)),
                ("JoinedAt", space => Time(space.JoinedAt)),
                ("PurposeRetention", space => space.PurposeRetention.ToString()),
                ("AiDataSharing", space => space.AiDataSharing.ToString()),
                ("MinimizeData", space => Flag(space.MinimizeData))));
            Add(zip, "units.csv", SpaceCsv(archive, space => space.Units,
                ("Name", unit => Text(unit.Name)),
                ("Symbol", unit => Text(unit.Symbol))));
            Add(zip, "resources.csv", SpaceCsv(archive, space => space.Resources,
                ("Name", resource => Text(resource.Name)),
                ("Unit", resource => Text(resource.Unit)),
                ("Color", resource => Text(resource.Color)),
                ("Icon", resource => Text(resource.Icon)),
                ("CreatedBy", resource => resource.CreatorType.ToString())));
            Add(zip, "meters.csv", SpaceCsv(archive, space => space.Meters,
                ("Resource", meter => Text(meter.ResourceName)),
                ("Name", meter => Text(meter.Name)),
                ("Room", meter => Text(meter.Room)),
                ("Archived", meter => Flag(meter.IsArchived))));
            Add(zip, "consumptions.csv", SpaceCsv(archive, space => space.Consumptions,
                ("Date", item => Date(item.Date)),
                ("Name", item => Text(item.Name)),
                ("Resource", item => Text(item.ResourceName)),
                ("Meter", item => Text(item.MeterName)),
                ("Room", item => Text(item.MeterRoom)),
                ("Unit", item => Text(item.Unit)),
                ("ValueType", item => item.ValueType.ToString()),
                ("Value", item => Number(item.Value)),
                ("StartsNewMeterSegment", item => Flag(item.StartsNewMeterSegment)),
                ("CalculatedConsumption", item => Number(item.CalculatedConsumption)),
                ("Description", item => Text(item.Description))));
            Add(zip, "costs.csv", SpaceCsv(archive, space => space.Costs,
                ("Resource", cost => Text(cost.ResourceName)),
                ("FirstDay", cost => Date(cost.Start)),
                ("LastDay", cost => Date(cost.End.AddDays(-1))),
                ("Amount", cost => Number(cost.Amount)),
                ("Note", cost => Text(cost.Note))));
            Add(zip, "limits.csv", SpaceCsv(archive, space => space.Limits,
                ("Name", limit => Text(limit.Name)),
                ("Description", limit => Text(limit.Description)),
                ("Resource", limit => Text(limit.ResourceName)),
                ("Room", limit => Text(limit.Room)),
                ("Unit", limit => Text(limit.Unit)),
                ("Threshold", limit => Number(limit.Threshold)),
                ("Period", limit => limit.Period.ToString()),
                ("Active", limit => Flag(limit.Active)),
                ("LastOccurrence", limit => Time(limit.LastOccurrence))));
            Add(zip, "todos.csv", SpaceCsv(archive, space => space.Todos,
                ("Name", todo => Text(todo.Name)),
                ("NextDate", todo => Date(todo.DueOn)),
                ("RepeatEvery", todo => todo.RepeatInterval?.ToString(CultureInfo.InvariantCulture)),
                ("RepeatUnit", todo => todo.RepeatUnit?.ToString()),
                ("AssignedToMe", todo => Flag(todo.AssignedToMe)),
                ("MyTurn", todo => Flag(todo.IsMyTurn))));
            Add(zip, "todo-history.csv", SpaceCsv(archive, space => space.TodoCompletions,
                ("Todo", item => Text(item.TodoName)),
                ("PlannedDate", item => Date(item.DueOn)),
                ("CompletedDate", item => Date(item.CompletedOn)),
                ("Skipped", item => Flag(item.IsSkipped)),
                ("CompletedByMe", item => Flag(item.CompletedByMe))));
            Add(zip, "categories.csv", SpaceCsv(archive, space => space.Categories,
                ("Name", category => Text(category.Name)),
                ("Kind", category => category.Kind.ToString()),
                ("Color", category => Text(category.Color)),
                ("Icon", category => Text(category.Icon)),
                ("CreatedBy", category => category.CreatorType.ToString())));
            Add(zip, "budgets.csv", SpaceCsv(archive, space => space.Budgets,
                ("Category", budget => Text(budget.CategoryName)),
                ("Amount", budget => Number(budget.Amount)),
                ("ValidFrom", budget => Date(budget.ValidFrom)),
                ("Active", budget => Flag(budget.Active)),
                ("Visibility", budget => budget.Visibility.ToString())));
            Add(zip, "accounts.csv", SpaceCsv(archive, space => space.Accounts,
                ("Name", account => Text(account.Name)),
                ("Kind", account => account.Kind.ToString()),
                ("IbanLast4", account => Text(account.IbanLast4)),
                ("Visibility", account => account.Visibility.ToString()),
                ("CreatedAt", account => Time(account.CreatedAt))));
            Add(zip, "transactions.csv", SpaceCsv(archive, space => space.Transactions,
                ("Date", item => Date(item.BookingDate)),
                ("Account", item => Text(item.AccountName)),
                ("Counterparty", item => Text(item.Counterparty)),
                ("Purpose", item => Text(item.Purpose)),
                ("Amount", item => Number(item.Amount)),
                ("Currency", item => item.Currency),
                ("Category", item => Text(item.CategoryName)),
                ("CategorySource", item => item.CategorySource?.ToString()),
                ("Status", item => item.Status.ToString()),
                ("IsTransfer", item => Flag(item.IsTransfer))));
            Add(zip, "category-rules.csv", SpaceCsv(archive, space => space.CategoryRules,
                ("Label", rule => Text(rule.Label)),
                ("Scope", rule => rule.Scope.ToString()),
                ("Category", rule => Text(rule.CategoryName)),
                ("Origin", rule => rule.Origin.ToString()),
                ("Priority", rule => rule.Priority.ToString(CultureInfo.InvariantCulture)),
                ("Visibility", rule => rule.Visibility.ToString())));
            Add(zip, "imports.csv", SpaceCsv(archive, space => space.Imports,
                ("FileName", import => Text(import.FileName)),
                ("Account", import => Text(import.AccountName)),
                ("Status", import => import.Status.ToString()),
                ("Rows", import => import.RowCount.ToString(CultureInfo.InvariantCulture)),
                ("Imported", import => import.ImportedCount.ToString(CultureInfo.InvariantCulture)),
                ("Errors", import => import.ErrorCount.ToString(CultureInfo.InvariantCulture)),
                ("CreatedAt", import => Time(import.CreatedAt)),
                ("CompletedAt", import => Time(import.CompletedAt))));
        }

        return output.ToArray();
    }

    private static void Add(ZipArchive zip, string name, byte[] content)
    {
        using var stream = zip.CreateEntry(name).Open();
        stream.Write(content);
    }

    /// <summary>Writes the rows of every space into one table, with the space in the first column.</summary>
    private static byte[] SpaceCsv<TRow>(
        ExportArchive archive,
        Func<ExportedSpaceData, IReadOnlyList<TRow>> rows,
        params (string Name, Func<TRow, string?> Value)[] columns) =>
        Csv(
            archive.Spaces.SelectMany(rows, (space, row) => (Space: space.Space.Name, Row: row)),
            [
                ("Space", item => Text(item.Space)),
                .. columns.Select(column => (column.Name, (Func<(string Space, TRow Row), string?>)(item => column.Value(item.Row))))
            ]);

    private static byte[] Csv<TRow>(IEnumerable<TRow> rows, params (string Name, Func<TRow, string?> Value)[] columns)
    {
        var writer = Sep.New(',').Writer(options => options with { Escape = true }).ToText();
        writer.Header.Add([.. columns.Select(column => column.Name)]);
        foreach (var item in rows)
        {
            using var row = writer.NewRow();
            foreach (var (name, value) in columns)
            {
                row[name].Set(value(item) ?? string.Empty);
            }
        }

        writer.Dispose();
        return CsvFiles.Encode(writer.ToString());
    }

    private static string Text(string? value) => CsvFiles.SanitizeText(value);

    private static string Flag(bool value) => value ? "true" : "false";

    private static string Number(decimal value) => value.ToString(CultureInfo.InvariantCulture);

    private static string? Date(DateOnly? value) => value?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string Date(DateTime value) => value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static string? Time(DateTime? value) => value?.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture);
}
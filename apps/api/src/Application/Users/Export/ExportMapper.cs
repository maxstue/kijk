using Kijk.Domain.Entities;
using Riok.Mapperly.Abstractions;

namespace Kijk.Application.Users.Export;

/// <summary>Projects entities to the rows of a data export. New columns must be added on purpose.</summary>
[Mapper]
internal static partial class ExportMapper
{
    public static partial ExportedUser ToExport(this User source);

    public static partial IQueryable<ExportedSpace> ToExport(this IQueryable<UserSpace> source);

    public static partial IQueryable<ExportedUnit> ToExport(this IQueryable<Unit> source);

    public static partial IQueryable<ExportedResource> ToExport(this IQueryable<Resource> source);

    public static partial IQueryable<ExportedResidence> ToExport(this IQueryable<Residence> source);

    public static partial IQueryable<ExportedMeterSeries> ToExport(this IQueryable<MeterSeries> source);

    public static partial IQueryable<ExportedConsumption> ToExport(this IQueryable<Consumption> source);

    public static partial IQueryable<ExportedLimit> ToExport(this IQueryable<Limit> source);

    public static partial IQueryable<ExportedCategory> ToExport(this IQueryable<Category> source);

    public static partial IQueryable<ExportedBudget> ToExport(this IQueryable<Budget> source);

    public static partial IQueryable<ExportedAccount> ToExport(this IQueryable<Account> source);

    public static partial IQueryable<ExportedTransaction> ToExport(this IQueryable<Transaction> source);

    public static partial IQueryable<ExportedCategoryRule> ToExport(this IQueryable<CategoryRule> source);

    public static partial IQueryable<ExportedImport> ToExport(this IQueryable<ImportJob> source);

    [MapProperty(new[] { nameof(UserSpace.Space), nameof(Space.Id) }, nameof(ExportedSpace.Id))]
    [MapProperty(new[] { nameof(UserSpace.Space), nameof(Space.Name) }, nameof(ExportedSpace.Name))]
    [MapProperty(new[] { nameof(UserSpace.Space), nameof(Space.Description) }, nameof(ExportedSpace.Description))]
    [MapProperty(new[] { nameof(UserSpace.Space), nameof(Space.IsPersonal) }, nameof(ExportedSpace.IsPersonal))]
    [MapProperty(new[] { nameof(UserSpace.Space), nameof(Space.PurposeRetention) }, nameof(ExportedSpace.PurposeRetention))]
    [MapProperty(new[] { nameof(UserSpace.Space), nameof(Space.AiDataSharing) }, nameof(ExportedSpace.AiDataSharing))]
    [MapProperty(new[] { nameof(UserSpace.Space), nameof(Space.MinimizeData) }, nameof(ExportedSpace.MinimizeData))]
    [MapProperty(new[] { nameof(UserSpace.Role), nameof(Role.Name) }, nameof(ExportedSpace.Role))]
    [MapProperty(nameof(UserSpace.CreatedAt), nameof(ExportedSpace.JoinedAt))]
    private static partial ExportedSpace Map(UserSpace source);

    [MapProperty(new[] { nameof(Resource.Unit), nameof(Unit.Symbol) }, nameof(ExportedResource.Unit))]
    private static partial ExportedResource Map(Resource source);

    [MapProperty(new[] { nameof(Consumption.Resource), nameof(Resource.Unit), nameof(Unit.Symbol) }, nameof(ExportedConsumption.Unit))]
    [MapProperty(new[] { nameof(Consumption.MeterSeries), nameof(MeterSeries.Residence), nameof(Residence.Name) }, nameof(ExportedConsumption.ResidenceName))]
    private static partial ExportedConsumption Map(Consumption source);

    [MapProperty(new[] { nameof(Limit.Resource), nameof(Resource.Unit), nameof(Unit.Symbol) }, nameof(ExportedLimit.Unit))]
    private static partial ExportedLimit Map(Limit source);
}
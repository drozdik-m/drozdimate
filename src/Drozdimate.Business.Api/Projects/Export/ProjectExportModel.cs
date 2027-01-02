namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// Everything an export of a project can contain, read at one moment.
/// </summary>
/// <remarks>
/// All numbers are exact and in man-hours, all shares in percent. The browser rounds them, picks the unit and decides which parts to show.
/// Nothing here is sent back, so there are no versions.
/// For a variant, every list and number has only its entries, apart from the areas and the modules it leaves out.
/// </remarks>
public class ProjectExportModel
{
    /// <summary>
    /// Gets the time of the export, by the clock of the server.
    /// </summary>
    public required DateTimeOffset ExportedAt { get; init; }

    /// <summary>
    /// Gets the name of the project.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the variant; <see langword="null"/> for all work.
    /// </summary>
    public required ExportVariantModel? Variant { get; init; }

    /// <summary>
    /// Gets the modules that the variant does not contain, in their order. All work leaves out none.
    /// </summary>
    public required IReadOnlyList<LeftOutModuleModel> LeftOutModules { get; init; } = [];

    /// <summary>
    /// Gets the warranty in percent.
    /// </summary>
    public required int Warranty { get; init; }

    /// <summary>
    /// Gets how many of 100 such projects end within the ranges of the final numbers.
    /// </summary>
    public required int RangeConfidence { get; init; }

    /// <summary>
    /// Gets the number of work items without children.
    /// </summary>
    public required int LeafCount { get; init; }

    /// <summary>
    /// Gets the number of these with an estimate.
    /// </summary>
    public required int EstimatedLeafCount { get; init; }

    /// <summary>
    /// Gets the totals; <see langword="null"/> when nothing is estimated.
    /// </summary>
    public required ExportEstimateModel? Estimate { get; init; }

    /// <summary>
    /// Gets how much effort the project may take with risks; <see langword="null"/> when nothing is estimated or no risk counts.
    /// </summary>
    public required RiskRangeModel? RiskRange { get; init; }

    /// <summary>
    /// Gets the total of the target shares in percent.
    /// </summary>
    public required int AreaShareTotal { get; init; }

    /// <summary>
    /// Gets a value indicating whether there are areas and their target shares total 100 %.
    /// </summary>
    public required bool HasCompleteAreaShares { get; init; }

    /// <summary>
    /// Gets the areas in their order.
    /// </summary>
    public required IReadOnlyList<ExportAreaModel> Areas { get; init; } = [];

    /// <summary>
    /// Gets the work items by area and then from top to bottom.
    /// </summary>
    public required IReadOnlyList<ExportWorkItemModel> WorkItems { get; init; } = [];

    /// <summary>
    /// Gets the work items that can move the whole project, the widest gap first.
    /// </summary>
    public required IReadOnlyList<WidestEstimateModel> WidestEstimates { get; init; } = [];

    /// <summary>
    /// Gets the risks in their order.
    /// </summary>
    public required IReadOnlyList<ExportRiskModel> Risks { get; init; } = [];

    /// <summary>
    /// Gets the numbers of all risks together.
    /// </summary>
    public required ExportRiskTotalsModel RiskTotals { get; init; }

    /// <summary>
    /// Gets the risks that cost the most on average, the highest first.
    /// </summary>
    public required IReadOnlyList<CostliestRiskModel> CostliestRisks { get; init; } = [];

    /// <summary>
    /// Gets what is missing or worth a check, in the order in which it is listed.
    /// </summary>
    public required IReadOnlyList<ExportTodoModel> Todos { get; init; } = [];

    /// <summary>
    /// Gets the boundaries by type, each type in its order.
    /// </summary>
    public required IReadOnlyList<ExportBoundaryModel> Boundaries { get; init; } = [];

    /// <summary>
    /// Gets all documents in their order, also outdated ones, because a boundary can name one as its source.
    /// </summary>
    public required IReadOnlyList<ExportDocumentModel> Documents { get; init; } = [];
}

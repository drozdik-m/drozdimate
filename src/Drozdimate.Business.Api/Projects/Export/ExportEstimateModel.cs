namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// The totals of a project in which something is estimated.
/// </summary>
public class ExportEstimateModel
{
    /// <summary>
    /// Gets the expected effort with its range.
    /// </summary>
    public required FinalNumberModel FinalWithoutWarranty { get; init; }

    /// <summary>
    /// Gets the same with the warranty.
    /// </summary>
    public required FinalNumberModel FinalWithWarranty { get; init; }

    /// <summary>
    /// Gets the sum of all areas.
    /// </summary>
    public required EffortNumbersModel WithoutWarranty { get; init; }

    /// <summary>
    /// Gets the warranty as its percentage of the sum.
    /// </summary>
    public required EffortNumbersModel Warranty { get; init; }

    /// <summary>
    /// Gets both together.
    /// </summary>
    public required EffortNumbersModel WithWarranty { get; init; }
}

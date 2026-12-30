namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// One area of a project with what its work items add up to.
/// </summary>
public class ExportAreaModel
{
    /// <summary>
    /// Gets the area id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the name.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the target share in percent.
    /// </summary>
    public required int TargetShare { get; init; }

    /// <summary>
    /// Gets the number of work items without children.
    /// </summary>
    public required int LeafCount { get; init; }

    /// <summary>
    /// Gets the number of these with an estimate.
    /// </summary>
    public required int EstimatedLeafCount { get; init; }

    /// <summary>
    /// Gets the sums of the estimates; <see langword="null"/> when nothing in the area is estimated.
    /// </summary>
    public required EffortNumbersModel? Numbers { get; init; }

    /// <summary>
    /// Gets the share of the expected effort in percent; <see langword="null"/> when nothing in the area is estimated or the project has an effort of 0.
    /// </summary>
    public required double? ActualShare { get; init; }

    /// <summary>
    /// Gets how close the share is to the target; <see langword="null"/> without a share, or when the targets do not total 100 %.
    /// </summary>
    public required ShareStatusModel? Status { get; init; }
}

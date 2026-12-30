namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// One work item with its place in the tree and what it adds up to.
/// </summary>
public class ExportWorkItemModel
{
    /// <summary>
    /// Gets the work item id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the id of its area.
    /// </summary>
    public required Guid AreaId { get; init; }

    /// <summary>
    /// Gets the id of the work item above it; <see langword="null"/> at the top of the area.
    /// </summary>
    public required Guid? ParentWorkItemId { get; init; }

    /// <summary>
    /// Gets the depth in the tree of the area, from 1 at the top.
    /// </summary>
    public required int Level { get; init; }

    /// <summary>
    /// Gets a value indicating whether it has children.
    /// </summary>
    public required bool IsBranch { get; init; }

    /// <summary>
    /// Gets the name.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the description; empty when there is none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the number of work items without children below a branch; 1 without children.
    /// </summary>
    public required int LeafCount { get; init; }

    /// <summary>
    /// Gets the number of these with an estimate.
    /// </summary>
    public required int EstimatedLeafCount { get; init; }

    /// <summary>
    /// Gets the estimate, or the sums of the estimates below a branch; <see langword="null"/> when nothing there is estimated.
    /// </summary>
    public required EffortNumbersModel? Numbers { get; init; }
}

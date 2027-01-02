using Drozdimate.Business.Api.Projects.Estimation;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// The content of one deleted work item.
/// </summary>
public class DeletedWorkItemModel
{
    /// <summary>
    /// Gets the id the item had.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the id of its parent, or <see langword="null"/> at the top level.
    /// </summary>
    public required Guid? ParentWorkItemId { get; init; }

    /// <summary>
    /// Gets the name.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the description; empty when there is none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the estimate, also one that a branch keeps, or <see langword="null"/> when there is none.
    /// </summary>
    public required ThreePointEstimateModel? Estimate { get; init; }

    /// <summary>
    /// Gets the own module, or <see langword="null"/> when there is none.
    /// </summary>
    public required Guid? ModuleId { get; init; }
}

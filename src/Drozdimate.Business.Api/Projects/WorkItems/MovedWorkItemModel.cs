using Drozdimate.Business.Api.Projects.Variants;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// The answer to a move.
/// </summary>
public class MovedWorkItemModel
{
    /// <summary>
    /// Gets the moved item. Items below it changed only their area, when the target is in another one.
    /// </summary>
    public required ProjectWorkItemModel Item { get; init; }

    /// <summary>
    /// Gets the own modules the move removed from the item and from those below it, because the new parent has a module or follows one.
    /// </summary>
    public required IReadOnlyList<WorkItemModuleChangeModel> ModuleChanges { get; init; } = [];
}

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// The work items an undo put back.
/// </summary>
public class RestoredWorkItemsModel
{
    /// <summary>
    /// Gets the items, each parent before its children.
    /// </summary>
    public required IReadOnlyList<ProjectWorkItemModel> Items { get; init; } = [];

    /// <summary>
    /// Gets the new ids of the items, so the caller can correct other deletes that refer to the old ones.
    /// </summary>
    public required IReadOnlyList<RestoredWorkItemIdModel> Ids { get; init; } = [];

    /// <summary>
    /// Gets a value indicating whether the items went to the end of the area's top level, because their former parent is gone or cannot hold them.
    /// </summary>
    public required bool AtTopLevel { get; init; }

    /// <summary>
    /// Gets a value indicating whether an item returned without its own module, because the module no longer exists.
    /// </summary>
    public required bool ModuleRemoved { get; init; }
}

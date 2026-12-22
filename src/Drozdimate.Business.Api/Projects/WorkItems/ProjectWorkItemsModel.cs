namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// Work items of a project: all of them, or the copies a duplicate created.
/// </summary>
public class ProjectWorkItemsModel
{
    /// <summary>
    /// Gets the items. A full list is ordered by area, parent and position; copies have the copied item first and each parent before its children.
    /// </summary>
    public required IReadOnlyList<ProjectWorkItemModel> Items { get; init; } = [];
}

using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Business.Projects.WorkItems;

/// <summary>
/// What the work item requests share: the mapping between the API contracts and the domain.
/// </summary>
internal static class ProjectWorkItemMapping
{
    /// <summary>
    /// Maps one work item.
    /// </summary>
    /// <param name="project">The project of the item, with its breakdown loaded.</param>
    /// <param name="item">The item.</param>
    /// <returns>The model.</returns>
    public static ProjectWorkItemModel ToModel(Project project, ProjectWorkItem item) => new()
    {
        Id = item.Id,
        AreaId = item.AreaId,
        ParentWorkItemId = item.ParentWorkItemId,
        Position = item.Position,
        Name = item.Name.Value,
        Description = item.Description.Value,
        IsBranch = BreakdownOf(project).IsBranch(item.Id),
        Version = item.ConcurrencyToken,
    };

    /// <summary>
    /// Maps the copy of a deleted subtree.
    /// </summary>
    /// <param name="deleted">The copy.</param>
    /// <returns>The model the person's browser keeps for the undo.</returns>
    public static DeletedWorkItemsModel ToModel(DeletedWorkItems deleted) => new()
    {
        AreaId = deleted.AreaId,
        ParentWorkItemId = deleted.ParentWorkItemId,
        PreviousSiblingIds = deleted.PreviousSiblingIds,
        Items = [.. deleted.Items.Select(ToItemModel)],
    };

    /// <summary>
    /// Maps several work items, in their order.
    /// </summary>
    /// <param name="project">The project of the items, with its breakdown loaded.</param>
    /// <param name="items">The items.</param>
    /// <returns>The models.</returns>
    public static IReadOnlyList<ProjectWorkItemModel> ToModels(Project project, IEnumerable<ProjectWorkItem> items)
        => [.. items.Select(e => ToModel(project, e))];

    /// <summary>
    /// Gets the work breakdown of a project that was loaded with it.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <returns>The breakdown.</returns>
    public static WorkBreakdown BreakdownOf(Project project)
        => project.WorkBreakdown ?? throw new InvalidOperationException("The project was loaded without its work breakdown.");

    /// <summary>
    /// Builds the copy of a deleted subtree from an undo request.
    /// </summary>
    /// <param name="request">The request.</param>
    /// <returns>The copy with checked values; the domain checks its structure.</returns>
    public static DeletedWorkItems ToDeletedWorkItems(RestoreWorkItemsRequest request) => new(
        request.AreaId,
        request.ParentWorkItemId,
        request.PreviousSiblingIds,
        [.. request.Items.Select(e => new DeletedWorkItem(e.Id, e.ParentWorkItemId, WorkItemName.CreateOrThrow(e.Name), WorkItemDescription.CreateOrThrow(e.Description)))]);

    private static DeletedWorkItemModel ToItemModel(DeletedWorkItem item) => new()
    {
        Id = item.Id,
        ParentWorkItemId = item.ParentWorkItemId,
        Name = item.Name.Value,
        Description = item.Description.Value,
    };
}

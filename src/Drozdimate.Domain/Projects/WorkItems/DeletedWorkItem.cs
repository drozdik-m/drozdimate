using Drozdimate.Domain.Projects.Estimation;

namespace Drozdimate.Domain.Projects.WorkItems;

/// <summary>
/// The content of one removed item.
/// </summary>
/// <remarks>
/// Content added to <see cref="ProjectWorkItem"/> later must be added here too, or an undo would lose it. A unit test compares the two.
/// </remarks>
/// <param name="Id">The id the item had. A restored item gets a new one.</param>
/// <param name="ParentWorkItemId">The id of the parent. For the first item, <see cref="DeletedWorkItems.ParentWorkItemId"/> decides instead.</param>
/// <param name="Name">The name.</param>
/// <param name="Description">The description.</param>
/// <param name="Estimate">The estimate, also when it was only kept on a branch; <see langword="null"/> when there was none.</param>
/// <param name="ModuleId">The own module, or <see langword="null"/>.</param>
public sealed record DeletedWorkItem(
    Guid Id,
    Guid? ParentWorkItemId,
    WorkItemName Name,
    WorkItemDescription Description,
    ThreePointEstimate? Estimate,
    Guid? ModuleId);

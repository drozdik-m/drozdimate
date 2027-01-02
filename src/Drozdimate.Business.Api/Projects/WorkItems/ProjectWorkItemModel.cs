using Drozdimate.Business.Api.Projects.Estimation;
using Drozdimate.Business.Api.Projects.Variants;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// One work item of a project, as a row of the Work items section shows it.
/// </summary>
public class ProjectWorkItemModel
{
    /// <summary>
    /// Gets the item's id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the area the item belongs to.
    /// </summary>
    public required Guid AreaId { get; init; }

    /// <summary>
    /// Gets the item this one is a part of; <see langword="null"/> at the top level of the area.
    /// </summary>
    public required Guid? ParentWorkItemId { get; init; }

    /// <summary>
    /// Gets the item's place among the items with the same area and parent, from 1 to their number.
    /// </summary>
    public required int Position { get; init; }

    /// <summary>
    /// Gets the item's name.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the item's description, exactly as saved; empty when there is none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets a value indicating whether the item has children. Only leaves are estimated.
    /// </summary>
    public required bool IsBranch { get; init; }

    /// <summary>
    /// Gets the version of the name and description. Changes of either send it back; the server refuses them with
    /// <see cref="WorkItemErrorCodes.ItemChanged"/> when someone changed the item in between. A move does not change it.
    /// </summary>
    public required Guid Version { get; init; }

    /// <summary>
    /// Gets the item's estimate; <see langword="null"/> when it is not estimated.
    /// A branch returns the estimate it keeps from when it was a leaf. It does not count until the item is a leaf again.
    /// </summary>
    public required ThreePointEstimateModel? Estimate { get; init; }

    /// <summary>
    /// Gets the version of the estimate. A change of the estimate sends it back. Nothing else changes it.
    /// </summary>
    public required Guid EstimateVersion { get; init; }

    /// <summary>
    /// Gets the own module of the item, or <see langword="null"/>. An item without one follows the nearest item above it that has one.
    /// </summary>
    public required Guid? ModuleId { get; init; }

    /// <summary>
    /// Gets the version of the own module. An assignment sends it back; the server refuses it with <see cref="ProjectVariantErrorCodes.EntryModuleChanged"/>
    /// when someone changed the module in between. No other change of the item needs it.
    /// </summary>
    public required Guid ModuleVersion { get; init; }
}

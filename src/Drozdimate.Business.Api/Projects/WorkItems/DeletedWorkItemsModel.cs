using Drozdimate.Business.Api.Projects.Risks;

namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// A deleted item with everything below it: what a <see cref="RestoreWorkItemsRequest"/> needs to undo the delete.
/// </summary>
/// <remarks>
/// The server keeps no copy a person could come back to later, so the caller holds this one for as long as it offers the undo.
/// </remarks>
public class DeletedWorkItemsModel
{
    /// <summary>
    /// Gets the area the items belonged to.
    /// </summary>
    public required Guid AreaId { get; init; }

    /// <summary>
    /// Gets the former parent of the deleted item, or <see langword="null"/> at the top level.
    /// </summary>
    public required Guid? ParentWorkItemId { get; init; }

    /// <summary>
    /// Gets the siblings that were before the deleted item, the nearest first.
    /// </summary>
    public required IReadOnlyList<Guid> PreviousSiblingIds { get; init; } = [];

    /// <summary>
    /// Gets the deleted item, then everything below it, each parent before its children and siblings in their order.
    /// </summary>
    public required IReadOnlyList<DeletedWorkItemModel> Items { get; init; } = [];

    /// <summary>
    /// Gets the links of risks to these items, which were removed with them.
    /// </summary>
    public required IReadOnlyList<RiskLinkModel> RiskLinks { get; init; } = [];
}

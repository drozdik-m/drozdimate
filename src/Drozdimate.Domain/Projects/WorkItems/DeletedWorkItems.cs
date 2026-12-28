using Drozdimate.Domain.Projects.Risks;

namespace Drozdimate.Domain.Projects.WorkItems;

/// <summary>
/// A copy of a removed item with everything below it, holding what is needed to put it back.
/// </summary>
/// <param name="AreaId">The area the items belonged to.</param>
/// <param name="ParentWorkItemId">The former parent of the removed item, or <see langword="null"/> at the top level.</param>
/// <param name="PreviousSiblingIds">The siblings that were before the removed item, the nearest first.</param>
/// <param name="Items">The removed item, then everything below it, each parent before its children and siblings in their order.</param>
/// <param name="RiskLinks">The links of risks to these items, which were removed with them.</param>
public sealed record DeletedWorkItems(
    Guid AreaId,
    Guid? ParentWorkItemId,
    IReadOnlyList<Guid> PreviousSiblingIds,
    IReadOnlyList<DeletedWorkItem> Items,
    IReadOnlyList<RiskLink> RiskLinks);

using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// One work item with its place in the tree and what it adds up to.
/// </summary>
/// <remarks>
/// An estimate that a branch kept from the time it was a leaf does not count.
/// </remarks>
/// <param name="Item">The work item.</param>
/// <param name="Level">Its depth in the tree of its area, from 1 at the top.</param>
/// <param name="IsBranch">Whether it has children.</param>
/// <param name="LeafCount">The number of leaves below a branch; 1 for a leaf.</param>
/// <param name="EstimatedLeafCount">The number of these leaves with an estimate.</param>
/// <param name="Numbers">The sums of these estimates; <see langword="null"/> when none of the leaves is estimated.</param>
public sealed record WorkItemSummary(ProjectWorkItem Item, int Level, bool IsBranch, int LeafCount, int EstimatedLeafCount, EffortNumbers? Numbers);

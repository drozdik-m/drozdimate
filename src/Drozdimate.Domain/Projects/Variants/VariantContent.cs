using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Domain.Projects.Variants;

/// <summary>
/// The entries of a project that a variant contains, or all of them for "All work".
/// </summary>
/// <remarks>
/// A leaf, a risk or a boundary is in a variant when it has no module, or when the variant contains its module. A branch is in it when a leaf below it is.
/// So a branch without one never looks like a leaf, and the estimate it keeps from before it had children never counts.
/// The browser repeats these rules in <c>variantContent.ts</c>, and the tests of both sides have the same cases.
/// </remarks>
public sealed class VariantContent
{
    private readonly HashSet<Guid>? _workItemIds;

    private VariantContent(
        ProjectVariant? variant,
        HashSet<Guid>? workItemIds,
        IReadOnlyList<ProjectRisk> risks,
        IReadOnlyList<ProjectBoundary> boundaries,
        IReadOnlyList<ProjectModule> leftOutModules)
    {
        Variant = variant;
        _workItemIds = workItemIds;
        Risks = risks;
        Boundaries = boundaries;
        LeftOutModules = leftOutModules;
    }

    /// <summary>
    /// Gets the variant; <see langword="null"/> for "All work".
    /// </summary>
    public ProjectVariant? Variant { get; }

    /// <summary>
    /// Gets the risks in it, in the order of the list.
    /// </summary>
    public IReadOnlyList<ProjectRisk> Risks { get; }

    /// <summary>
    /// Gets the boundaries in it, in the order of the lists.
    /// </summary>
    public IReadOnlyList<ProjectBoundary> Boundaries { get; }

    /// <summary>
    /// Gets the modules it leaves out, in their order. "All work" leaves out none.
    /// </summary>
    public IReadOnlyList<ProjectModule> LeftOutModules { get; }

    /// <summary>
    /// Tells whether a work item is in it.
    /// </summary>
    /// <param name="workItemId">A work item of the project.</param>
    /// <returns><see langword="true"/> when it is.</returns>
    public bool HasWorkItem(Guid workItemId) => _workItemIds?.Contains(workItemId) ?? true;

    /// <summary>
    /// Finds the entries of a variant in the complete lists of its project.
    /// </summary>
    /// <param name="variant">The variant, or <see langword="null"/> for "All work".</param>
    /// <param name="plan">The modules and variants of the project.</param>
    /// <param name="workBreakdown">All work items, because whether an item is a leaf follows from all of them.</param>
    /// <param name="risks">All risks.</param>
    /// <param name="boundaries">All boundaries.</param>
    /// <returns>The content.</returns>
    internal static VariantContent Of(
        ProjectVariant? variant,
        VariantPlan plan,
        WorkBreakdown workBreakdown,
        IEnumerable<ProjectRisk> risks,
        IEnumerable<ProjectBoundary> boundaries)
    {
        if (variant is null)
        {
            return new VariantContent(null, null, [.. risks], [.. boundaries], []);
        }

        var includedIds = variant.ModuleIds.ToHashSet();
        var modulesOfItems = workBreakdown.ModulesOfItems();
        return new VariantContent(
            variant,
            WorkItemsIn(),
            [.. risks.Where(e => IsIncluded((e.WorkItemId is not null ? modulesOfItems[e.WorkItemId.Value] : null) ?? e.ModuleId))],
            [.. boundaries.Where(e => IsIncluded(e.ModuleId))],
            [.. plan.Modules.Where(e => !includedIds.Contains(e.Id))]);

        bool IsIncluded(Guid? moduleId) => moduleId is null || includedIds.Contains(moduleId.Value);

        HashSet<Guid> WorkItemsIn()
        {
            var parentIds = workBreakdown.Items.ToDictionary(e => e.Id, e => e.ParentWorkItemId);
            var itemIds = new HashSet<Guid>();
            foreach (var leafId in workBreakdown.LeavesOf().Select(e => e.Id).Where(e => IsIncluded(modulesOfItems[e])))
            {
                // The leaf, and every branch above it that no other leaf has brought in yet
                Guid? next = leafId;
                while (next is not null && itemIds.Add(next.Value))
                {
                    next = parentIds[next.Value];
                }
            }

            return itemIds;
        }
    }
}

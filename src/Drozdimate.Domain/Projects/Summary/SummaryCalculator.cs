using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// Calculates the summary of a project whose parts are all loaded, for a variant or for all work.
/// </summary>
/// <remarks>
/// The browser repeats these rules in <c>projectSummary.ts</c>, so its numbers include changes that are still being stored.
/// The tests of both sides have the same cases (specs/015-project-summary/data-model.md).
/// Every number comes from the entries of the variant. Only the to-dos about the structure of the project look at all of them.
/// </remarks>
internal static class SummaryCalculator
{
    /// <summary>
    /// How far a sum may miss a limit it should meet exactly, because the computer holds 0.1 + 0.2 as 0.30000000000000004.
    /// </summary>
    private const double Tolerance = 0.000001;

    /// <summary>
    /// The decimals to which two values are compared for their order. They match <see cref="Tolerance"/>.
    /// </summary>
    private const int OrderDecimals = 6;

    /// <summary>
    /// Calculates the summary.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="content">The entries that count.</param>
    /// <param name="workBreakdown">All its work items.</param>
    /// <param name="riskList">All its risks.</param>
    /// <param name="boundaryList">All its boundaries.</param>
    /// <param name="variantPlan">Its modules.</param>
    /// <param name="documents">Its documents, of which only the state is needed.</param>
    /// <returns>The summary.</returns>
    public static ProjectSummary Calculate(
        Project project,
        VariantContent content,
        WorkBreakdown workBreakdown,
        RiskList riskList,
        BoundaryList boundaryList,
        VariantPlan variantPlan,
        IReadOnlyCollection<ProjectDocument> documents)
    {
        var leaves = workBreakdown.LeavesInOrder(project.Areas.Select(e => e.Id)).Where(e => content.HasWorkItem(e.Id)).ToList();
        var total = project.TotalOf(leaves);
        var projectEffort = total.Effort?.Expected;

        // The table
        var areas = project.Areas
            .Select(e => SummarizeArea(e, project.TotalOf(leaves.Where(leaf => leaf.AreaId == e.Id)), leaves, projectEffort, project.HasCompleteAreaShares))
            .ToList();
        var withoutWarranty = AddUp(leaves);
        var warranty = project.Warranty.Value / 100d;

        // The final numbers
        var final = total.Effort is not null ? new FinalNumber(total.Effort.Expected, total.Effort.Low, total.Effort.High) : null;
        var finalWithWarranty = final is not null
            ? new FinalNumber(final.Expected * (1 + warranty), final.Low * (1 + warranty), final.High * (1 + warranty))
            : null;

        // What to look at
        var standoutItems = FindWorkItems(leaves, projectEffort);
        var unusedAreaCount = project.Areas.Count(e => e.TargetWorkloadShare.Value > 0 && workBreakdown.CountInArea(e.Id) == 0);
        return new ProjectSummary(
            content,
            areas,
            SummarizeWorkItems([.. workBreakdown.ItemsInOrder(project.Areas.Select(e => e.Id)).Where(e => content.HasWorkItem(e.Item.Id))]),
            total,
            withoutWarranty,
            withoutWarranty?.Times(warranty),
            withoutWarranty?.Times(1 + warranty),
            final,
            finalWithWarranty,
            SummarizeRisks(content.Risks, RiskReserve.Of(content.Risks, projectEffort), final, finalWithWarranty),
            standoutItems,
            FindRisks(content.Risks, projectEffort),
            [.. FindTodos(project, content, areas, total, standoutItems.Count, unusedAreaCount, riskList, boundaryList, variantPlan, documents)]);
    }

    private static AreaSummary SummarizeArea(ProjectArea area, EffortTotal total, IEnumerable<ProjectWorkItem> leaves, double? projectEffort, bool isShareTotalComplete)
    {
        var numbers = AddUp(leaves.Where(e => e.AreaId == area.Id));
        if (numbers is null || projectEffort is not > 0)
        {
            return new AreaSummary(area, total, numbers, null, null, null);
        }

        var share = numbers.Expected / projectEffort.Value * 100;
        if (!isShareTotalComplete)
        {
            return new AreaSummary(area, total, numbers, share, null, null);
        }

        // In whole tenths of a point, so the status always agrees with the numbers a person reads
        var difference = InTenths(share) - (area.TargetWorkloadShare.Value * 10);
        var status = Math.Abs(difference) switch
        {
            <= SummaryLimits.OnTargetPoints * 10 => ShareStatus.OnTarget,
            <= SummaryLimits.BitOffPoints * 10 => ShareStatus.BitOff,
            _ => ShareStatus.FarOff,
        };
        return new AreaSummary(area, total, numbers, share, status, difference / 10d);
    }

    /// <summary>
    /// Rounds a percentage to one decimal, halves up, as the browser does.
    /// </summary>
    /// <param name="percent">The exact percentage.</param>
    /// <returns>The number of tenths.</returns>
    private static int InTenths(double percent) => (int)Math.Floor((percent * 10) + 0.5 + 1e-9);

    private static EffortNumbers? AddUp(IEnumerable<ProjectWorkItem> leaves)
        => leaves.Select(e => LeafSums.Of(e.Estimate)).Aggregate(LeafSums.None, (sums, leaf) => sums.Plus(leaf)).ToNumbers();

    /// <summary>
    /// Adds up the leaves below every branch in one walk.
    /// </summary>
    /// <param name="items">All items in reading order, with their levels.</param>
    /// <returns>The items in the same order, with their sums.</returns>
    private static WorkItemSummary[] SummarizeWorkItems(IReadOnlyList<(ProjectWorkItem Item, int Level)> items)
    {
        var summaries = new WorkItemSummary[items.Count];
        var sumsByBranch = new Dictionary<Guid, LeafSums>();

        // Backwards, so everything below an item is added up before the item itself
        for (var i = items.Count - 1; i >= 0; i--)
        {
            var (item, level) = items[i];
            var isBranch = sumsByBranch.TryGetValue(item.Id, out var below);
            var sums = isBranch ? below : LeafSums.Of(item.Estimate);
            summaries[i] = new WorkItemSummary(item, level, isBranch, sums.LeafCount, sums.EstimatedLeafCount, sums.ToNumbers());
            if (item.ParentWorkItemId is not null)
            {
                sumsByBranch[item.ParentWorkItemId.Value] = sumsByBranch.GetValueOrDefault(item.ParentWorkItemId.Value).Plus(sums);
            }
        }

        return summaries;
    }

    private static RiskSummary SummarizeRisks(IReadOnlyCollection<ProjectRisk> risks, RiskReserve reserve, FinalNumber? final, FinalNumber? finalWithWarranty)
    {
        var levels = risks.Select(e => e.Rating?.Level).OfType<RiskLevel>().ToList();
        var countByLevel = RiskLevel.GetAll().ToDictionary(e => e, e => levels.Count(level => level == e));
        var share = final?.Expected is > 0 ? reserve.Effort / final.Expected * 100 : null;
        if (final is null || finalWithWarranty is null || reserve.Effort is null)
        {
            return new RiskSummary(reserve, share, countByLevel, []);
        }

        var allImpacts = risks.Where(e => e.Rating is not null).Sum(e => e.EffortIn(final.Expected).Impact ?? 0);
        return new RiskSummary(
            reserve,
            share,
            countByLevel,
            [Case(RiskCaseKind.NoneHappens, 0), Case(RiskCaseKind.OnAverage, reserve.Effort.Value), Case(RiskCaseKind.AllHappen, allImpacts)]);

        // The warranty is a percentage of the estimate, so it is the same in every case
        RiskCase Case(RiskCaseKind kind, double extraEffort) => new(kind, extraEffort, final.Expected + extraEffort, finalWithWarranty.Expected + extraEffort);
    }

    private static List<StandoutWorkItem> FindWorkItems(IEnumerable<ProjectWorkItem> leaves, double? projectEffort)
    {
        if (projectEffort is not > 0)
        {
            return [];
        }

        return
        [
            .. leaves
                .Select(e => e.Estimate is not null ? Measure(e, e.Estimate, projectEffort.Value) : null)
                .OfType<StandoutWorkItem>()
                .Where(e => IsAtLeast(e.ShareOfProject, SummaryLimits.WorkItemGapPercent) && IsAtLeast(e.Gap, e.Expected))
                .OrderByDescending(e => Math.Round(e.Gap, OrderDecimals)),
        ];
    }

    private static StandoutWorkItem Measure(ProjectWorkItem item, ThreePointEstimate estimate, double projectEffort)
    {
        var (min, mostLikely, max) = ((double)estimate.Optimistic.Value, (double)estimate.MostLikely.Value, (double)estimate.Pessimistic.Value);
        return new StandoutWorkItem(item, max - min, (min + (4 * mostLikely) + max) / 6, (max - min) / projectEffort * 100);
    }

    private static List<StandoutRisk> FindRisks(IEnumerable<ProjectRisk> risks, double? projectEffort)
    {
        if (projectEffort is not > 0)
        {
            return [];
        }

        return
        [
            .. risks
                .Select(e => (Risk: e, Effort: e.EffortIn(projectEffort)))
                .Where(e => e.Effort.Expected is not null)
                .Select(e => new StandoutRisk(e.Risk, e.Effort.Impact ?? 0, e.Effort.Expected ?? 0, (e.Effort.Expected ?? 0) / projectEffort.Value * 100))
                .Where(e => IsAtLeast(e.ShareOfProject, SummaryLimits.RiskEffortPercent))
                .OrderByDescending(e => Math.Round(e.Expected, OrderDecimals)),
        ];
    }

    private static bool IsAtLeast(double value, double limit) => value >= limit - Tolerance;

    private static IEnumerable<SummaryTodo> FindTodos(
        Project project,
        VariantContent content,
        IReadOnlyCollection<AreaSummary> areas,
        EffortTotal total,
        int standoutItemCount,
        int unusedAreaCount,
        RiskList riskList,
        BoundaryList boundaryList,
        VariantPlan variantPlan,
        IReadOnlyCollection<ProjectDocument> documents)
    {
        var (risks, boundaries) = (content.Risks, content.Boundaries);
        var outdatedIds = documents.Where(e => e.State == ProjectDocumentState.Outdated).Select(e => e.Id).ToHashSet();

        // In the order of the kinds, each with whether it applies.
        // What the project lacks as a whole does not depend on the variant: areas to fill, shares, risks and exclusions to add, modules to describe.
        (bool Applies, SummaryTodo Todo)[] todos =
        [
            Some(SummaryTodoKind.EstimateWorkItems, total.LeafCount - total.EstimatedLeafCount, total.LeafCount),
            Some(SummaryTodoKind.FillAreas, unusedAreaCount),
            Some(SummaryTodoKind.RateRisks, risks.Count(e => e.Rating is null), risks.Count),
            (!project.HasCompleteAreaShares, new SummaryTodo(SummaryTodoKind.CompleteShares, project.AreaShareTotal)),
            Some(SummaryTodoKind.CheckAreasFarOff, areas.Count(e => e.Status == ShareStatus.FarOff)),
            Some(SummaryTodoKind.CheckWorkItems, standoutItemCount),
            Some(SummaryTodoKind.RespondToRisks, risks.Count(e => e.Rating is not null && e.Rating.Level != RiskLevel.Low && e.Response is null)),
            (!riskList.Risks.Any(), new SummaryTodo(SummaryTodoKind.AddRisks, 0)),
            Some(SummaryTodoKind.ConfirmAssumptions, boundaries.Count(e => e.Type == BoundaryType.Assumption)),
            Some(SummaryTodoKind.CheckOutdatedSources, boundaries.Count(e => e.SourceDocumentId is not null && outdatedIds.Contains(e.SourceDocumentId.Value))),
            (boundaryList.Boundaries.All(e => e.Type != BoundaryType.Exclusion), new SummaryTodo(SummaryTodoKind.AddExclusions, 0)),
            Some(SummaryTodoKind.DescribeModules, variantPlan.Modules.Count(e => e.Description.Value.Length == 0)),
        ];
        return todos.Where(e => e.Applies).Select(e => e.Todo);

        static (bool Applies, SummaryTodo Todo) Some(SummaryTodoKind kind, int count, int? outOf = null) => (count > 0, new SummaryTodo(kind, count, outOf));
    }

    /// <summary>
    /// The estimates of several leaves added up. They stay decimal until the end, so nothing is lost on the way.
    /// </summary>
    /// <param name="LeafCount">The number of leaves.</param>
    /// <param name="EstimatedLeafCount">The number of leaves with an estimate.</param>
    /// <param name="Min">The sum of the optimistic efforts.</param>
    /// <param name="MostLikely">The sum of the most likely efforts.</param>
    /// <param name="Max">The sum of the pessimistic efforts.</param>
    private readonly record struct LeafSums(int LeafCount, int EstimatedLeafCount, decimal Min, decimal MostLikely, decimal Max)
    {
        public static LeafSums None => default;

        public static LeafSums Of(ThreePointEstimate? estimate) => estimate is not null
            ? new LeafSums(1, 1, estimate.Optimistic.Value, estimate.MostLikely.Value, estimate.Pessimistic.Value)
            : new LeafSums(1, 0, 0, 0, 0);

        public LeafSums Plus(LeafSums other) => new(
            LeafCount + other.LeafCount,
            EstimatedLeafCount + other.EstimatedLeafCount,
            Min + other.Min,
            MostLikely + other.MostLikely,
            Max + other.Max);

        public EffortNumbers? ToNumbers()
        {
            if (EstimatedLeafCount == 0)
            {
                return null;
            }

            var (min, mostLikely, max) = ((double)Min, (double)MostLikely, (double)Max);
            return new EffortNumbers(min, mostLikely, max, (min + (4 * mostLikely) + max) / 6);
        }
    }
}

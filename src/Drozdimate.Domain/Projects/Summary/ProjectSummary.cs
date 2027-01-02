using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.Variants;

namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// Everything an overview of a project shows: totals by area, the final numbers, the risk range, what stands out and what is left to do.
/// </summary>
/// <remarks>
/// All numbers are exact and in man-hours. Whoever shows them rounds them, picks the unit and writes the sentences.
/// </remarks>
/// <param name="Content">The entries that count: those of a variant, or all of them.</param>
/// <param name="Areas">One entry for each area, in their order.</param>
/// <param name="WorkItems">Every work item that counts, by area and then from top to bottom.</param>
/// <param name="Total">What these work items add up to.</param>
/// <param name="WithoutWarranty">The sum of all areas; <see langword="null"/> when nothing is estimated.</param>
/// <param name="Warranty">The warranty as its percentage of <paramref name="WithoutWarranty"/>; <see langword="null"/> when nothing is estimated.</param>
/// <param name="WithWarranty">Both together; <see langword="null"/> when nothing is estimated.</param>
/// <param name="FinalWithoutWarranty">The expected effort with its range; <see langword="null"/> when nothing is estimated.</param>
/// <param name="FinalWithWarranty">The same with the warranty; <see langword="null"/> when nothing is estimated.</param>
/// <param name="Risks">The numbers of the risks.</param>
/// <param name="WorkItemsThatStandOut">The work items that can move the whole project, the widest gap first.</param>
/// <param name="RisksThatStandOut">The risks that cost the most on average, the highest expected extra effort first.</param>
/// <param name="Todos">What is missing or worth a check, in the order of <see cref="SummaryTodoKind"/>.</param>
public sealed record ProjectSummary(
    VariantContent Content,
    IReadOnlyList<AreaSummary> Areas,
    IReadOnlyList<WorkItemSummary> WorkItems,
    EffortTotal Total,
    EffortNumbers? WithoutWarranty,
    EffortNumbers? Warranty,
    EffortNumbers? WithWarranty,
    FinalNumber? FinalWithoutWarranty,
    FinalNumber? FinalWithWarranty,
    RiskSummary Risks,
    IReadOnlyList<StandoutWorkItem> WorkItemsThatStandOut,
    IReadOnlyList<StandoutRisk> RisksThatStandOut,
    IReadOnlyList<SummaryTodo> Todos);

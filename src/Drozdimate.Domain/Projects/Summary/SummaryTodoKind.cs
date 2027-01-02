using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// The kinds of to-dos in the order in which they are listed. The first three make the numbers incomplete, the others are worth a check.
/// </summary>
/// <param name="name">The name of the member, the same as in the API.</param>
public sealed class SummaryTodoKind(EnumerationName name) : StaticEnumeration<SummaryTodoKind>(name)
{
    /// <summary>
    /// Leaves have no estimate, so the numbers are incomplete.
    /// </summary>
    public static readonly SummaryTodoKind EstimateWorkItems = new(new EnumerationName("estimate-work-items"));

    /// <summary>
    /// Areas with a target share above 0 % have no work items, so the numbers are incomplete.
    /// </summary>
    public static readonly SummaryTodoKind FillAreas = new(new EnumerationName("fill-areas"));

    /// <summary>
    /// Risks are not rated, so the risk range is incomplete.
    /// </summary>
    public static readonly SummaryTodoKind RateRisks = new(new EnumerationName("rate-risks"));

    /// <summary>
    /// The target shares do not total 100 %, also because there are no areas.
    /// </summary>
    public static readonly SummaryTodoKind CompleteShares = new(new EnumerationName("complete-shares"));

    /// <summary>
    /// Areas are far off their target.
    /// </summary>
    public static readonly SummaryTodoKind CheckAreasFarOff = new(new EnumerationName("check-areas-far-off"));

    /// <summary>
    /// Work items stand out.
    /// </summary>
    public static readonly SummaryTodoKind CheckWorkItems = new(new EnumerationName("check-work-items"));

    /// <summary>
    /// Risks with the level Medium or High have no response.
    /// </summary>
    public static readonly SummaryTodoKind RespondToRisks = new(new EnumerationName("respond-to-risks"));

    /// <summary>
    /// The project has no risks.
    /// </summary>
    public static readonly SummaryTodoKind AddRisks = new(new EnumerationName("add-risks"));

    /// <summary>
    /// The project has assumptions, which nobody has confirmed.
    /// </summary>
    public static readonly SummaryTodoKind ConfirmAssumptions = new(new EnumerationName("confirm-assumptions"));

    /// <summary>
    /// Boundaries come from an outdated document.
    /// </summary>
    public static readonly SummaryTodoKind CheckOutdatedSources = new(new EnumerationName("check-outdated-sources"));

    /// <summary>
    /// The project does not say what its price leaves out.
    /// </summary>
    public static readonly SummaryTodoKind AddExclusions = new(new EnumerationName("add-exclusions"));

    /// <summary>
    /// Modules have no description, which a client reads when a variant leaves them out.
    /// </summary>
    public static readonly SummaryTodoKind DescribeModules = new(new EnumerationName("describe-modules"));
}

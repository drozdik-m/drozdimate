namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// The kinds of to-dos in the order in which they are listed. The first three make the numbers incomplete, the others are worth a check.
/// </summary>
public enum SummaryTodoKind
{
    /// <summary>
    /// Leaves have no estimate, so the numbers are incomplete.
    /// </summary>
    EstimateWorkItems,

    /// <summary>
    /// Areas with a target share above 0 % have no work items, so the numbers are incomplete.
    /// </summary>
    FillAreas,

    /// <summary>
    /// Risks are not rated, so the risk range is incomplete.
    /// </summary>
    RateRisks,

    /// <summary>
    /// The target shares do not total 100 %, also because there are no areas.
    /// </summary>
    CompleteShares,

    /// <summary>
    /// Areas are far off their target.
    /// </summary>
    CheckAreasFarOff,

    /// <summary>
    /// Work items stand out.
    /// </summary>
    CheckWorkItems,

    /// <summary>
    /// Risks with the level Medium or High have no response.
    /// </summary>
    RespondToRisks,

    /// <summary>
    /// The project has no risks.
    /// </summary>
    AddRisks,

    /// <summary>
    /// The project has assumptions, which nobody has confirmed.
    /// </summary>
    ConfirmAssumptions,

    /// <summary>
    /// Boundaries come from an outdated document.
    /// </summary>
    CheckOutdatedSources,

    /// <summary>
    /// The project does not say what its price leaves out.
    /// </summary>
    AddExclusions,
}

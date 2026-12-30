namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// The limits by which a summary judges and selects. They are chosen for this app and are the same in every project.
/// </summary>
public static class SummaryLimits
{
    /// <summary>
    /// The most percentage points between the share of an area and its target for <see cref="ShareStatus.OnTarget"/>.
    /// </summary>
    public const int OnTargetPoints = 3;

    /// <summary>
    /// The most percentage points between the share of an area and its target for <see cref="ShareStatus.BitOff"/>.
    /// </summary>
    public const int BitOffPoints = 10;

    /// <summary>
    /// The smallest gap of a work item that stands out, in percent of the expected effort of the project.
    /// </summary>
    public const int WorkItemGapPercent = 3;

    /// <summary>
    /// The smallest expected extra effort of a risk that stands out, in percent of the expected effort of the project.
    /// </summary>
    public const int RiskEffortPercent = 1;
}

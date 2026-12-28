namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Stable error codes of risks that callers react to, sent as the <c>code</c> of the problem details.
/// </summary>
/// <remarks>
/// They repeat the domain's codes, which the API contracts cannot reference. An unknown risk answers 404 without a code of its own.
/// </remarks>
public static class ProjectRiskErrorCodes
{
    /// <summary>
    /// The text is empty after trimming. The message is under <c>Text</c>.
    /// </summary>
    public const string TextEmpty = "RiskTextEmpty";

    /// <summary>
    /// The text is longer than <see cref="ProjectRiskLimits.TextMaxLength"/>. The message is under <c>Text</c>.
    /// </summary>
    public const string TextTooLong = "RiskTextTooLong";

    /// <summary>
    /// The description is longer than <see cref="ProjectRiskLimits.DescriptionMaxLength"/>. The message is under <c>Description</c>.
    /// </summary>
    public const string DescriptionTooLong = "RiskDescriptionTooLong";

    /// <summary>
    /// The note is longer than <see cref="ProjectRiskLimits.ResponseNoteMaxLength"/>. The message is under <c>ResponseNote</c>.
    /// </summary>
    public const string ResponseNoteTooLong = "RiskResponseNoteTooLong";

    /// <summary>
    /// The impact in man-hours is below 0 or above <see cref="ProjectRiskLimits.ImpactMhMax"/>. The message is under <c>ImpactMh</c>.
    /// </summary>
    public const string ImpactMhOutOfRange = "RiskImpactMhOutOfRange";

    /// <summary>
    /// The impact in man-hours has more than <see cref="ProjectRiskLimits.ImpactMhMaxDecimals"/> decimal places. The message is under <c>ImpactMh</c>.
    /// </summary>
    public const string ImpactMhTooPrecise = "RiskImpactMhTooPrecise";

    /// <summary>
    /// The project would have more than <see cref="ProjectRiskLimits.MaxRisks"/> risks.
    /// </summary>
    public const string LimitReached = "RiskLimitReached";

    /// <summary>
    /// The chosen work item is not one of the project. The message is under <c>WorkItemId</c>.
    /// </summary>
    public const string WorkItemNotFound = "RiskWorkItemNotFound";

    /// <summary>
    /// The chosen boundary is not one of the project. The message is under <c>BoundaryId</c>.
    /// </summary>
    public const string BoundaryNotFound = "RiskBoundaryNotFound";

    /// <summary>
    /// Someone changed the content of the risk since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string RiskChanged = "RiskChanged";

    /// <summary>
    /// The neighbor a move names is no longer in the list. Answered with 409 Conflict.
    /// </summary>
    public const string MoveTargetChanged = "RiskMoveTargetChanged";

    /// <summary>
    /// Others kept changing the risks at the same moment, so nothing was stored. The same request can be sent again. Answered with 409 Conflict.
    /// </summary>
    public const string Busy = "RiskListBusy";
}

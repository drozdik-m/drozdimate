namespace Drozdimate.Business.Api.Projects.WorkItems;

/// <summary>
/// Stable error codes of work items that callers react to, sent as the <c>code</c> of the problem details.
/// </summary>
/// <remarks>
/// They repeat the domain's codes, which the API contracts cannot reference. An unknown item or area answers 404 without a code of its own.
/// </remarks>
public static class WorkItemErrorCodes
{
    /// <summary>
    /// The name is empty after trimming. The message is under <c>Name</c>.
    /// </summary>
    public const string NameEmpty = "WorkItemNameEmpty";

    /// <summary>
    /// The name is longer than <see cref="WorkItemLimits.NameMaxLength"/>. The message is under <c>Name</c>.
    /// </summary>
    public const string NameTooLong = "WorkItemNameTooLong";

    /// <summary>
    /// The description is longer than <see cref="WorkItemLimits.DescriptionMaxLength"/>. The message is under <c>Description</c>.
    /// </summary>
    public const string DescriptionTooLong = "WorkItemDescriptionTooLong";

    /// <summary>
    /// The project would have more than <see cref="WorkItemLimits.MaxItems"/> work items.
    /// </summary>
    public const string LimitReached = "WorkItemLimitReached";

    /// <summary>
    /// The tree would have more than <see cref="WorkItemLimits.MaxLevels"/> levels.
    /// </summary>
    public const string TooDeep = "WorkItemTooDeep";

    /// <summary>
    /// A move names the item itself, or an item below it, as the target.
    /// </summary>
    public const string MoveIntoItself = "WorkItemMoveIntoItself";

    /// <summary>
    /// The items to restore are not one subtree with each parent before its children.
    /// </summary>
    public const string RestoreInvalid = "WorkItemRestoreInvalid";

    /// <summary>
    /// A number of an estimate is outside <see cref="Estimation.EstimationLimits.EffortMin"/> to <see cref="Estimation.EstimationLimits.EffortMax"/>.
    /// </summary>
    public const string EffortOutOfRange = "ManHoursOutOfRange";

    /// <summary>
    /// A number of an estimate has more than <see cref="Estimation.EstimationLimits.EffortMaxDecimals"/> decimal places.
    /// </summary>
    public const string EffortTooPrecise = "ManHoursTooPrecise";

    /// <summary>
    /// The pessimistic effort is below the optimistic one. The message is under <c>Pessimistic</c>.
    /// </summary>
    public const string PessimisticBelowOptimistic = "EstimatePessimisticBelowOptimistic";

    /// <summary>
    /// The most likely effort is not between the other two. The message is under <c>MostLikely</c>.
    /// </summary>
    public const string MostLikelyOutsideRange = "EstimateMostLikelyOutsideRange";

    /// <summary>
    /// The item to estimate has children, so its effort is the sum of theirs.
    /// </summary>
    public const string ItemIsBranch = "WorkItemIsBranch";

    /// <summary>
    /// Someone changed the estimate since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string EstimateChanged = "WorkItemEstimateChanged";

    /// <summary>
    /// Someone changed the name or description since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string ItemChanged = "WorkItemChanged";

    /// <summary>
    /// The parent or the neighbor a move names is no longer there. Answered with 409 Conflict.
    /// </summary>
    public const string MoveTargetChanged = "WorkItemMoveTargetChanged";

    /// <summary>
    /// Others kept changing the work items at the same moment, so nothing was stored. The same request can be sent again. Answered with 409 Conflict.
    /// </summary>
    public const string Busy = "WorkBreakdownBusy";
}

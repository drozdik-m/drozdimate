namespace Drozdimate.Business.Api.Projects.Estimation;

/// <summary>
/// Stable error codes of the estimation settings that callers react to, sent as the <c>code</c> of the problem details.
/// </summary>
/// <remarks>
/// They repeat the domain's codes, which the API contracts cannot reference. The codes of estimates are in <see cref="WorkItems.WorkItemErrorCodes"/>.
/// </remarks>
public static class EstimationErrorCodes
{
    /// <summary>
    /// The correlation is outside its limits. The message is under <c>Correlation</c>.
    /// </summary>
    public const string CorrelationOutOfRange = "CorrelationOutOfRange";

    /// <summary>
    /// The correlation has more than <see cref="EstimationLimits.CorrelationMaxDecimals"/> decimal places. The message is under <c>Correlation</c>.
    /// </summary>
    public const string CorrelationTooPrecise = "CorrelationTooPrecise";

    /// <summary>
    /// The spread divisor is outside its limits. The message is under <c>SpreadDivisor</c>.
    /// </summary>
    public const string SpreadDivisorOutOfRange = "SpreadDivisorOutOfRange";

    /// <summary>
    /// The spread divisor has more than <see cref="EstimationLimits.SpreadDivisorMaxDecimals"/> decimal place. The message is under <c>SpreadDivisor</c>.
    /// </summary>
    public const string SpreadDivisorTooPrecise = "SpreadDivisorTooPrecise";

    /// <summary>
    /// The range confidence is not one of <see cref="EstimationLimits.RangeConfidences"/>. The message is under <c>RangeConfidence</c>.
    /// </summary>
    public const string RangeConfidenceNotAllowed = "RangeConfidenceNotAllowed";

    /// <summary>
    /// Someone changed the settings since the caller loaded the version it sent. Answered with 409 Conflict.
    /// </summary>
    public const string SettingsChanged = "EstimationSettingsChanged";
}

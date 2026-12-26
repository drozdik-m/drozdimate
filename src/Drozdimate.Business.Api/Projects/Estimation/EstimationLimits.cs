namespace Drozdimate.Business.Api.Projects.Estimation;

/// <summary>
/// Limits and defaults of estimates and estimation settings; equal to the domain constants and the checks of the database.
/// </summary>
/// <remarks>
/// The frontend repeats them in <c>features/projects/limits.ts</c>.
/// </remarks>
public static class EstimationLimits
{
    /// <summary>
    /// The smallest effort, in man-hours.
    /// </summary>
    public const decimal EffortMin = 0;

    /// <summary>
    /// The largest effort of a single number, in man-hours.
    /// </summary>
    public const decimal EffortMax = 1_000;

    /// <summary>
    /// The most decimal places of an effort.
    /// </summary>
    public const int EffortMaxDecimals = 2;

    /// <summary>
    /// The smallest correlation.
    /// </summary>
    public const decimal CorrelationMin = 0;

    /// <summary>
    /// The largest correlation.
    /// </summary>
    public const decimal CorrelationMax = 1;

    /// <summary>
    /// The most decimal places of the correlation.
    /// </summary>
    public const int CorrelationMaxDecimals = 2;

    /// <summary>
    /// The correlation of a new project.
    /// </summary>
    public const decimal CorrelationDefault = 0.2m;

    /// <summary>
    /// The smallest spread divisor.
    /// </summary>
    public const decimal SpreadDivisorMin = 1;

    /// <summary>
    /// The largest spread divisor.
    /// </summary>
    public const decimal SpreadDivisorMax = 6;

    /// <summary>
    /// The most decimal places of the spread divisor.
    /// </summary>
    public const int SpreadDivisorMaxDecimals = 1;

    /// <summary>
    /// The spread divisor of a new project.
    /// </summary>
    public const decimal SpreadDivisorDefault = 6;

    /// <summary>
    /// The range confidence of a new project, in percent.
    /// </summary>
    public const int RangeConfidenceDefault = 80;

    /// <summary>
    /// Gets the range confidences to choose from, in percent.
    /// </summary>
    public static IReadOnlyList<int> RangeConfidences { get; } = [50, 80, 90, 95];
}

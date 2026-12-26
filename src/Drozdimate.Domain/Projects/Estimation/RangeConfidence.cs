using MartinDrozdik.DDD.Numbers;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Estimation;

/// <summary>
/// How likely the actual effort is to land in the shown range, in percent, if the estimates are right.
/// </summary>
/// <param name="number">The checked number.</param>
public sealed class RangeConfidence(CheckedNumber<RangeConfidence, int> number)
    : NumberValueObject<RangeConfidence, int>(number), INumberValueObject<RangeConfidence, int>
{
    /// <summary>
    /// The code of a confidence that is not offered.
    /// </summary>
    public const string NotAllowedErrorCode = "RangeConfidenceNotAllowed";

    /// <summary>
    /// Gets the offered confidences with the distance from the expected effort to an end of the range, as a multiple of the uncertainty.
    /// </summary>
    /// <remarks>
    /// The factors are quantiles of the normal distribution.
    /// </remarks>
    public static IReadOnlyDictionary<int, double> Factors { get; } = new Dictionary<int, double>
    {
        [50] = 0.674,
        [80] = 1.282,
        [90] = 1.645,
        [95] = 1.960,
    };

    /// <inheritdoc />
    /// <remarks>
    /// The detail key is the field clients send, so a form can show the message next to it.
    /// </remarks>
    public static NumberRules<int> Rules { get; } = NumberRules<int>.For(nameof(EstimationSettings.RangeConfidence))
        .Must(Factors.ContainsKey, "The range confidence must be 50, 80, 90 or 95 %.").WithCode(NotAllowedErrorCode);

    /// <summary>
    /// Gets the distance from the expected effort to an end of the range, as a multiple of the uncertainty.
    /// </summary>
    public double Factor => Factors[Value];

    /// <inheritdoc />
    static RangeConfidence INumberValueObject<RangeConfidence, int>.New(CheckedNumber<RangeConfidence, int> number) => new(number);
}

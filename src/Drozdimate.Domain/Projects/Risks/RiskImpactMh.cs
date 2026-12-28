using MartinDrozdik.DDD.Numbers;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// The known impact of a risk in man-hours, which a person enters instead of relying on the share of <see cref="RiskImpact"/>.
/// </summary>
/// <remarks>
/// 0 is valid: the risk threatens something other than effort, such as a deadline.
/// </remarks>
/// <param name="number">The checked number.</param>
public sealed class RiskImpactMh(CheckedNumber<RiskImpactMh, decimal> number)
    : NumberValueObject<RiskImpactMh, decimal>(number), INumberValueObject<RiskImpactMh, decimal>
{
    /// <summary>
    /// The smallest impact.
    /// </summary>
    public const decimal Min = 0;

    /// <summary>
    /// The largest impact.
    /// </summary>
    public const decimal Max = 10_000;

    /// <summary>
    /// The most decimal places.
    /// </summary>
    public const int MaxDecimals = 2;

    /// <summary>
    /// The code of an impact outside <see cref="Min"/> to <see cref="Max"/>.
    /// </summary>
    public const string OutOfRangeErrorCode = "RiskImpactMhOutOfRange";

    /// <summary>
    /// The code of an impact with more than <see cref="MaxDecimals"/> decimal places.
    /// </summary>
    public const string TooPreciseErrorCode = "RiskImpactMhTooPrecise";

    /// <inheritdoc />
    public static NumberRules<decimal> Rules { get; } = NumberRules<decimal>.For(nameof(ProjectRisk.ImpactMh))
        .Between(Min, Max).WithCode(OutOfRangeErrorCode).WithMessage("The impact of a risk must be from 0 to 10,000 man-hours.")
        .MaxDecimals(MaxDecimals).WithCode(TooPreciseErrorCode).WithMessage($"The impact of a risk can have at most {MaxDecimals} decimal places.");

    /// <inheritdoc />
    static RiskImpactMh INumberValueObject<RiskImpactMh, decimal>.New(CheckedNumber<RiskImpactMh, decimal> number) => new(number);
}

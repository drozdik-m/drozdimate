using MartinDrozdik.DDD.Numbers;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Estimation;

/// <summary>
/// How reliably the actual effort lands between the optimistic and the pessimistic one.
/// </summary>
/// <remarks>
/// The distance between the two divided by this number is the uncertainty of an item. A lower number makes ranges wider.
/// </remarks>
/// <param name="number">The checked number.</param>
public sealed class SpreadDivisor(CheckedNumber<SpreadDivisor, decimal> number)
    : NumberValueObject<SpreadDivisor, decimal>(number), INumberValueObject<SpreadDivisor, decimal>
{
    /// <summary>
    /// The smallest divisor.
    /// </summary>
    public const decimal Min = 1;

    /// <summary>
    /// The largest divisor, which is the classic PERT value.
    /// </summary>
    public const decimal Max = 6;

    /// <summary>
    /// The most decimal places.
    /// </summary>
    public const int MaxDecimals = 1;

    /// <summary>
    /// The code of a divisor outside <see cref="Min"/> to <see cref="Max"/>.
    /// </summary>
    public const string OutOfRangeErrorCode = "SpreadDivisorOutOfRange";

    /// <summary>
    /// The code of a divisor with more than <see cref="MaxDecimals"/> decimal place.
    /// </summary>
    public const string TooPreciseErrorCode = "SpreadDivisorTooPrecise";

    private const string RuleMessage = "The spread divisor must be from 1 to 6, with at most 1 decimal place.";

    /// <inheritdoc />
    /// <remarks>
    /// The detail key is the field clients send, so a form can show the message next to it.
    /// </remarks>
    public static NumberRules<decimal> Rules { get; } = NumberRules<decimal>.For(nameof(EstimationSettings.SpreadDivisor))
        .Between(Min, Max).WithCode(OutOfRangeErrorCode).WithMessage(RuleMessage)
        .MaxDecimals(MaxDecimals).WithCode(TooPreciseErrorCode).WithMessage(RuleMessage);

    /// <inheritdoc />
    static SpreadDivisor INumberValueObject<SpreadDivisor, decimal>.New(CheckedNumber<SpreadDivisor, decimal> number) => new(number);
}

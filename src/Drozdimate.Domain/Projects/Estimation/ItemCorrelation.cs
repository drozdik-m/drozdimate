using MartinDrozdik.DDD.Numbers;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Estimation;

/// <summary>
/// How much the work items of a project tend to overrun together, for example because the same team does them.
/// </summary>
/// <remarks>
/// At 0 every item goes its own way, at 1 all go well or badly at once. A higher number makes ranges wider.
/// </remarks>
/// <param name="number">The checked number.</param>
public sealed class ItemCorrelation(CheckedNumber<ItemCorrelation, decimal> number)
    : NumberValueObject<ItemCorrelation, decimal>(number), INumberValueObject<ItemCorrelation, decimal>
{
    /// <summary>
    /// The smallest correlation: items are independent.
    /// </summary>
    public const decimal Min = 0;

    /// <summary>
    /// The largest correlation: items move together completely.
    /// </summary>
    public const decimal Max = 1;

    /// <summary>
    /// The most decimal places.
    /// </summary>
    public const int MaxDecimals = 2;

    /// <summary>
    /// The code of a correlation outside <see cref="Min"/> to <see cref="Max"/>.
    /// </summary>
    public const string OutOfRangeErrorCode = "CorrelationOutOfRange";

    /// <summary>
    /// The code of a correlation with more than <see cref="MaxDecimals"/> decimal places.
    /// </summary>
    public const string TooPreciseErrorCode = "CorrelationTooPrecise";

    private const string RuleMessage = "The correlation must be from 0 to 1, with at most 2 decimal places.";

    /// <inheritdoc />
    /// <remarks>
    /// The detail key is the field clients send, so a form can show the message next to it.
    /// </remarks>
    public static NumberRules<decimal> Rules { get; } = NumberRules<decimal>.For(nameof(EstimationSettings.Correlation))
        .Between(Min, Max).WithCode(OutOfRangeErrorCode).WithMessage(RuleMessage)
        .MaxDecimals(MaxDecimals).WithCode(TooPreciseErrorCode).WithMessage(RuleMessage);

    /// <inheritdoc />
    static ItemCorrelation INumberValueObject<ItemCorrelation, decimal>.New(CheckedNumber<ItemCorrelation, decimal> number) => new(number);
}

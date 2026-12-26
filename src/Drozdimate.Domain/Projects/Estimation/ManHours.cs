using MartinDrozdik.DDD.Numbers;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Estimation;

/// <summary>
/// An effort a person enters, in man-hours: the work one person does in one hour.
/// </summary>
/// <remarks>
/// 0 is a valid effort and means "no work needed"; an effort nobody entered is a missing <see cref="ThreePointEstimate"/> instead.
/// </remarks>
/// <param name="number">The checked number.</param>
public sealed class ManHours(CheckedNumber<ManHours, decimal> number)
    : NumberValueObject<ManHours, decimal>(number), INumberValueObject<ManHours, decimal>
{
    /// <summary>
    /// The smallest effort.
    /// </summary>
    public const decimal Min = 0;

    /// <summary>
    /// The largest effort of a single number.
    /// </summary>
    public const decimal Max = 1_000;

    /// <summary>
    /// The most decimal places.
    /// </summary>
    public const int MaxDecimals = 2;

    /// <summary>
    /// The code of an effort outside <see cref="Min"/> to <see cref="Max"/>.
    /// </summary>
    public const string OutOfRangeErrorCode = "ManHoursOutOfRange";

    /// <summary>
    /// The code of an effort with more than <see cref="MaxDecimals"/> decimal places.
    /// </summary>
    public const string TooPreciseErrorCode = "ManHoursTooPrecise";

    /// <inheritdoc />
    public static NumberRules<decimal> Rules { get; } = NumberRules<decimal>.For(nameof(ManHours))
        .Between(Min, Max).WithCode(OutOfRangeErrorCode).WithMessage("An effort must be from 0 to 1,000 man-hours.")
        .MaxDecimals(MaxDecimals).WithCode(TooPreciseErrorCode).WithMessage($"An effort can have at most {MaxDecimals} decimal places.");

    /// <inheritdoc />
    static ManHours INumberValueObject<ManHours, decimal>.New(CheckedNumber<ManHours, decimal> number) => new(number);
}

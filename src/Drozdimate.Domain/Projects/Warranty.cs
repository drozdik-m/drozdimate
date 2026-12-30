using MartinDrozdik.DDD.Numbers;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// The extra effort for fixing defects free of charge after delivery, in whole percent of the project's estimate.
/// </summary>
/// <remarks>
/// It does not cover what may go wrong during the project: that is the <see cref="Risks.RiskReserve"/>.
/// The <see cref="Summary.ProjectSummary"/> adds it to the estimate for the final numbers.
/// </remarks>
/// <param name="number">The checked number.</param>
public sealed class Warranty(CheckedNumber<Warranty, int> number)
    : NumberValueObject<Warranty, int>(number), INumberValueObject<Warranty, int>
{
    /// <summary>
    /// The smallest warranty: nothing is kept for fixing defects.
    /// </summary>
    public const int MinPercent = 0;

    /// <summary>
    /// The largest warranty: as much as the estimate itself.
    /// </summary>
    public const int MaxPercent = 100;

    /// <summary>
    /// The code of a warranty outside <see cref="MinPercent"/> to <see cref="MaxPercent"/>.
    /// </summary>
    public const string OutOfRangeErrorCode = "ProjectWarrantyOutOfRange";

    /// <inheritdoc />
    /// <remarks>
    /// The detail key is the field clients send, so a form can show the message next to it.
    /// </remarks>
    public static NumberRules<int> Rules { get; } = NumberRules<int>.For(nameof(Project.Warranty))
        .Between(MinPercent, MaxPercent).WithCode(OutOfRangeErrorCode).WithMessage($"The warranty must be a whole number from {MinPercent} to {MaxPercent}.");

    /// <summary>
    /// Gets the warranty of a new project: 20 %.
    /// </summary>
    /// <remarks>
    /// Declared after <see cref="Rules"/>, which have to exist when it is created.
    /// </remarks>
    public static Warranty Default { get; } = CreateOrThrow(20);

    /// <inheritdoc />
    static Warranty INumberValueObject<Warranty, int>.New(CheckedNumber<Warranty, int> number) => new(number);
}

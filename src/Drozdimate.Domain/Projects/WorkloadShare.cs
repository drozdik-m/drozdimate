using MartinDrozdik.DDD.Numbers;
using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects;

/// <summary>
/// The share of a project's effort that estimates will recommend for one area, in whole percent.
/// </summary>
/// <remarks>
/// The shares of a project's areas are meant to total 100 %, but a single share does not know the others.
/// <see cref="Project.HasCompleteAreaShares"/> tells whether they do.
/// </remarks>
/// <param name="number">The checked number.</param>
public sealed class WorkloadShare(CheckedNumber<WorkloadShare, int> number)
    : NumberValueObject<WorkloadShare, int>(number), INumberValueObject<WorkloadShare, int>
{
    /// <summary>
    /// The smallest share: the area gets no recommended effort.
    /// </summary>
    public const int MinPercent = 0;

    /// <summary>
    /// The largest share: the area gets the whole recommended effort.
    /// </summary>
    public const int MaxPercent = 100;

    /// <summary>
    /// The code of a share outside <see cref="MinPercent"/> to <see cref="MaxPercent"/>.
    /// </summary>
    public const string OutOfRangeErrorCode = "ProjectAreaShareOutOfRange";

    /// <inheritdoc />
    /// <remarks>
    /// The detail key is the field clients send, so a form can show the message next to it.
    /// </remarks>
    public static NumberRules<int> Rules { get; } = NumberRules<int>.For(nameof(ProjectArea.TargetWorkloadShare))
        .Between(MinPercent, MaxPercent).WithCode(OutOfRangeErrorCode).WithMessage($"An area share must be a whole number from {MinPercent} to {MaxPercent}.");

    /// <inheritdoc />
    static WorkloadShare INumberValueObject<WorkloadShare, int>.New(CheckedNumber<WorkloadShare, int> number) => new(number);
}

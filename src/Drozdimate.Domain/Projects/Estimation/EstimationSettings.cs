using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Estimation;

/// <summary>
/// The numbers that decide how wide the ranges of a project are. They never change an estimate or an expected effort.
/// </summary>
/// <remarks>
/// It holds only valid values and any combination of them is allowed, so it has no rules of its own.
/// </remarks>
public sealed class EstimationSettings : ValueObject
{
    private EstimationSettings(ItemCorrelation correlation, SpreadDivisor spreadDivisor, RangeConfidence rangeConfidence)
    {
        Correlation = correlation;
        SpreadDivisor = spreadDivisor;
        RangeConfidence = rangeConfidence;
    }

    /// <summary>
    /// Gets the settings of a new project: a common rule of thumb for the correlation, the classic PERT divisor, and 80 %.
    /// </summary>
    public static EstimationSettings Default { get; } = Create(
        ItemCorrelation.CreateOrThrow(0.2m),
        SpreadDivisor.CreateOrThrow(6),
        RangeConfidence.CreateOrThrow(80));

    /// <summary>
    /// Gets how much items tend to overrun together.
    /// </summary>
    public ItemCorrelation Correlation { get; }

    /// <summary>
    /// Gets how reliably the actual effort lands between the optimistic and the pessimistic one.
    /// </summary>
    public SpreadDivisor SpreadDivisor { get; }

    /// <summary>
    /// Gets how likely the actual effort is to land in the shown range.
    /// </summary>
    public RangeConfidence RangeConfidence { get; }

    /// <summary>
    /// Creates settings.
    /// </summary>
    /// <param name="correlation">How much items tend to overrun together.</param>
    /// <param name="spreadDivisor">How reliably the actual effort lands between the optimistic and the pessimistic one.</param>
    /// <param name="rangeConfidence">How likely the actual effort is to land in the shown range.</param>
    /// <returns>The settings.</returns>
    public static EstimationSettings Create(ItemCorrelation correlation, SpreadDivisor spreadDivisor, RangeConfidence rangeConfidence)
    {
        ArgumentNullException.ThrowIfNull(correlation);
        ArgumentNullException.ThrowIfNull(spreadDivisor);
        ArgumentNullException.ThrowIfNull(rangeConfidence);
        return new EstimationSettings(correlation, spreadDivisor, rangeConfidence);
    }

    /// <inheritdoc />
    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Correlation;
        yield return SpreadDivisor;
        yield return RangeConfidence;
    }
}

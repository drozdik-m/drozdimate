namespace Drozdimate.Domain.Projects.Estimation;

/// <summary>
/// What the leaves of an area or a project add up to.
/// </summary>
/// <remarks>
/// A leaf without an estimate is counted but never treated as 0, so a total cannot look finished while it is too low.
/// </remarks>
/// <param name="LeafCount">The number of leaves.</param>
/// <param name="EstimatedLeafCount">The number of leaves with an estimate.</param>
/// <param name="Effort">The effort of the estimated leaves; <see langword="null"/> when nothing is estimated.</param>
public sealed record EffortTotal(int LeafCount, int EstimatedLeafCount, EffortRange? Effort)
{
    /// <summary>
    /// Adds up leaves. How they are nested in the tree makes no difference.
    /// </summary>
    /// <param name="leaves">The effort of each leaf; <see langword="null"/> for a leaf that is not estimated.</param>
    /// <param name="settings">The settings of the project.</param>
    /// <returns>The total.</returns>
    public static EffortTotal Of(IEnumerable<ItemEffort?> leaves, EstimationSettings settings)
    {
        ArgumentNullException.ThrowIfNull(leaves);
        ArgumentNullException.ThrowIfNull(settings);

        var (leafCount, estimatedCount) = (0, 0);
        var (expected, uncertainties, squaredUncertainties) = (0d, 0d, 0d);
        foreach (var leaf in leaves)
        {
            leafCount++;
            if (leaf is not null)
            {
                estimatedCount++;
                expected += leaf.Expected;
                uncertainties += leaf.Uncertainty;
                squaredUncertainties += leaf.Uncertainty * leaf.Uncertainty;
            }
        }

        if (estimatedCount == 0)
        {
            return new EffortTotal(leafCount, 0, null);
        }

        // Independent items partly cancel out, items that move together add up in full; the correlation weighs the two
        var correlation = (double)settings.Correlation.Value;
        var uncertainty = Math.Sqrt(((1 - correlation) * squaredUncertainties) + (correlation * uncertainties * uncertainties));
        var distance = settings.RangeConfidence.Factor * uncertainty;
        return new EffortTotal(
            leafCount,
            estimatedCount,
            new EffortRange(expected, uncertainty, Low: Math.Max(0, expected - distance), High: expected + distance));
    }
}

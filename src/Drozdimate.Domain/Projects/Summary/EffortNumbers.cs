namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// The sums of the estimates of several work items, in man-hours.
/// </summary>
/// <param name="Min">The sum of the optimistic efforts.</param>
/// <param name="MostLikely">The sum of the most likely efforts.</param>
/// <param name="Max">The sum of the pessimistic efforts.</param>
/// <param name="Expected">The sum of the expected efforts.</param>
public sealed record EffortNumbers(double Min, double MostLikely, double Max, double Expected)
{
    /// <summary>
    /// Gets the plain average of the three sums. It is for comparison only.
    /// </summary>
    public double Average => (Min + MostLikely + Max) / 3;

    /// <summary>
    /// Multiplies every number.
    /// </summary>
    /// <param name="factor">The factor.</param>
    /// <returns>The new numbers.</returns>
    public EffortNumbers Times(double factor) => new(Min * factor, MostLikely * factor, Max * factor, Expected * factor);
}

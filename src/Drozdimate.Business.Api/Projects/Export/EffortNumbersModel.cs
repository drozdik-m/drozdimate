namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// The sums of several estimates, in man-hours.
/// </summary>
public class EffortNumbersModel
{
    /// <summary>
    /// Gets the sum of the optimistic efforts.
    /// </summary>
    public required double Min { get; init; }

    /// <summary>
    /// Gets the sum of the most likely efforts.
    /// </summary>
    public required double MostLikely { get; init; }

    /// <summary>
    /// Gets the sum of the pessimistic efforts.
    /// </summary>
    public required double Max { get; init; }

    /// <summary>
    /// Gets the sum of the expected efforts.
    /// </summary>
    public required double Expected { get; init; }
}

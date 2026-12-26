namespace Drozdimate.Business.Api.Projects.Estimation;

/// <summary>
/// The numbers that decide how wide the ranges of a project are.
/// </summary>
public class EstimationSettingsModel
{
    /// <summary>
    /// Gets how much work items tend to overrun together: 0 when each goes its own way, 1 when all move at once.
    /// </summary>
    public required decimal Correlation { get; init; }

    /// <summary>
    /// Gets the number the distance between the optimistic and the pessimistic effort is divided by to get an item's uncertainty.
    /// </summary>
    public required decimal SpreadDivisor { get; init; }

    /// <summary>
    /// Gets how likely the actual effort is to land in a range, in percent; one of <see cref="EstimationLimits.RangeConfidences"/>.
    /// </summary>
    public required int RangeConfidence { get; init; }

    /// <summary>
    /// Gets the version of the settings. An edit of the settings sends it back. Edits of the name or the description do not change it.
    /// </summary>
    public required Guid Version { get; init; }
}

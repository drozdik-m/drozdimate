namespace Drozdimate.Business.Api.Projects.Estimation;

/// <summary>
/// The estimate of a work item: three efforts in man-hours, always sent and stored together.
/// </summary>
/// <remarks>
/// Each is from <see cref="EstimationLimits.EffortMin"/> to <see cref="EstimationLimits.EffortMax"/> with at most <see cref="EstimationLimits.EffortMaxDecimals"/> decimal places.
/// </remarks>
public class ThreePointEstimateModel
{
    /// <summary>
    /// Gets the effort if everything goes well.
    /// </summary>
    public required decimal Optimistic { get; init; }

    /// <summary>
    /// Gets the most probable effort, from <see cref="Optimistic"/> to <see cref="Pessimistic"/>.
    /// </summary>
    public required decimal MostLikely { get; init; }

    /// <summary>
    /// Gets the effort if most things go wrong; not below <see cref="Optimistic"/>.
    /// </summary>
    public required decimal Pessimistic { get; init; }
}

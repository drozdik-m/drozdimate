using Drozdimate.Domain.Projects.Estimation;

namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// What one area takes, compared with its target share.
/// </summary>
/// <param name="Area">The area.</param>
/// <param name="Total">What its work items add up to.</param>
/// <param name="Numbers">The sums of its estimates; <see langword="null"/> when nothing in it is estimated.</param>
/// <param name="ActualShare">Its expected effort in percent of all areas; <see langword="null"/> when nothing in it is estimated or the project has an effort of 0.</param>
/// <param name="Status">How close the share is to the target; <see langword="null"/> without a share, or when the targets do not total 100 %.</param>
/// <param name="Difference">The rounded share minus the target in percentage points, so positive means over; <see langword="null"/> without a status.</param>
public sealed record AreaSummary(ProjectArea Area, EffortTotal Total, EffortNumbers? Numbers, double? ActualShare, ShareStatus? Status, double? Difference);

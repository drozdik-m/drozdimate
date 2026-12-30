namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// How close the share of an area is to its target, up or down.
/// </summary>
/// <remarks>
/// It is calculated and never stored, so it is not a <c>StaticEnumeration</c>.
/// </remarks>
public enum ShareStatus
{
    /// <summary>
    /// Up to <see cref="SummaryLimits.OnTargetPoints"/>.
    /// </summary>
    OnTarget,

    /// <summary>
    /// Up to <see cref="SummaryLimits.BitOffPoints"/>.
    /// </summary>
    BitOff,

    /// <summary>
    /// More than that.
    /// </summary>
    FarOff,
}

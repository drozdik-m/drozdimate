using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Summary;

/// <summary>
/// How close the share of an area is to its target, up or down.
/// </summary>
/// <remarks>
/// It is calculated and never stored.
/// </remarks>
/// <param name="name">The name of the member, the same as in the API.</param>
public sealed class ShareStatus(EnumerationName name) : StaticEnumeration<ShareStatus>(name)
{
    /// <summary>
    /// Up to <see cref="SummaryLimits.OnTargetPoints"/>.
    /// </summary>
    public static readonly ShareStatus OnTarget = new(new EnumerationName("on-target"));

    /// <summary>
    /// Up to <see cref="SummaryLimits.BitOffPoints"/>.
    /// </summary>
    public static readonly ShareStatus BitOff = new(new EnumerationName("bit-off"));

    /// <summary>
    /// More than that.
    /// </summary>
    public static readonly ShareStatus FarOff = new(new EnumerationName("far-off"));
}

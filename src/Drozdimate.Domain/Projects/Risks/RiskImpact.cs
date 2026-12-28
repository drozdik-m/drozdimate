using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// How much extra effort a risk costs if it happens, in relation to the size of the project.
/// </summary>
/// <param name="name">The name the impact is stored under.</param>
/// <param name="projectShare">The share of the project's expected effort used in calculations, from 0 to 1.</param>
public sealed class RiskImpact(EnumerationName name, decimal projectShare) : StaticEnumeration<RiskImpact>(name)
{
    /// <summary>
    /// Nobody would change the plan.
    /// </summary>
    public static readonly RiskImpact Minor = new(new EnumerationName("minor"), 0.01m);

    /// <summary>
    /// Some work has to be moved.
    /// </summary>
    public static readonly RiskImpact Moderate = new(new EnumerationName("moderate"), 0.03m);

    /// <summary>
    /// The plan or the budget has to be agreed again.
    /// </summary>
    public static readonly RiskImpact Major = new(new EnumerationName("major"), 0.10m);

    /// <summary>
    /// The project itself is in question.
    /// </summary>
    public static readonly RiskImpact Severe = new(new EnumerationName("severe"), 0.25m);

    /// <summary>
    /// Gets the share of the project's expected effort used in calculations, from 0 to 1.
    /// </summary>
    public decimal ProjectShare { get; } = projectShare;
}

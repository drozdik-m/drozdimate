using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// How probable it is that a risk happens during the project.
/// </summary>
/// <param name="name">The name the likelihood is stored under.</param>
/// <param name="probability">The probability used in calculations, from 0 to 1.</param>
public sealed class RiskLikelihood(EnumerationName name, decimal probability) : StaticEnumeration<RiskLikelihood>(name)
{
    /// <summary>
    /// It has happened somewhere, but nobody expects it here.
    /// </summary>
    public static readonly RiskLikelihood Rare = new(new EnumerationName("rare"), 0.05m);

    /// <summary>
    /// It happens in one of five projects like this one.
    /// </summary>
    public static readonly RiskLikelihood Unlikely = new(new EnumerationName("unlikely"), 0.20m);

    /// <summary>
    /// It is almost as likely as not.
    /// </summary>
    public static readonly RiskLikelihood Possible = new(new EnumerationName("possible"), 0.40m);

    /// <summary>
    /// It would be a surprise if it did not happen.
    /// </summary>
    public static readonly RiskLikelihood Likely = new(new EnumerationName("likely"), 0.70m);

    /// <summary>
    /// Gets the probability used in calculations, from 0 to 1.
    /// </summary>
    public decimal Probability { get; } = probability;
}

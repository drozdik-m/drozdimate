using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// How much a rated risk deserves attention.
/// </summary>
/// <remarks>
/// It follows from the <see cref="RiskRating"/> and is never stored.
/// </remarks>
/// <param name="name">The name of the member, the same as in the API.</param>
public sealed class RiskLevel(EnumerationName name) : StaticEnumeration<RiskLevel>(name)
{
    /// <summary>
    /// Keep it on the list.
    /// </summary>
    public static readonly RiskLevel Low = new(new EnumerationName("low"));

    /// <summary>
    /// Decide on a response.
    /// </summary>
    public static readonly RiskLevel Medium = new(new EnumerationName("medium"));

    /// <summary>
    /// Decide on a response before promising a price or a date.
    /// </summary>
    public static readonly RiskLevel High = new(new EnumerationName("high"));
}

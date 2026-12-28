namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// How much a rated risk deserves attention.
/// </summary>
/// <remarks>
/// It follows from the <see cref="RiskRating"/> and is neither stored nor part of the API, so it is not a <c>StaticEnumeration</c>.
/// </remarks>
public enum RiskLevel
{
    /// <summary>
    /// Keep it on the list.
    /// </summary>
    Low,

    /// <summary>
    /// Decide on a response.
    /// </summary>
    Medium,

    /// <summary>
    /// Decide on a response before promising a price or a date.
    /// </summary>
    High,
}

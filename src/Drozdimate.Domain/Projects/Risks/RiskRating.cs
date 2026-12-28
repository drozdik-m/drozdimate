using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Risks;

/// <summary>
/// The cell a person picked for a risk in the matrix of likelihoods and impacts.
/// </summary>
/// <remarks>
/// Likelihood and impact exist only together, so a risk is either rated or not.
/// </remarks>
public sealed class RiskRating : ValueObject
{
    /// <summary>
    /// The level of each cell. It is a fixed table, so nobody has to calculate to understand it.
    /// </summary>
    private static readonly Dictionary<RiskLikelihood, Dictionary<RiskImpact, RiskLevel>> Levels = new()
    {
        [RiskLikelihood.Likely] = Row(RiskLevel.Low, RiskLevel.Medium, RiskLevel.High, RiskLevel.High),
        [RiskLikelihood.Possible] = Row(RiskLevel.Low, RiskLevel.Medium, RiskLevel.High, RiskLevel.High),
        [RiskLikelihood.Unlikely] = Row(RiskLevel.Low, RiskLevel.Low, RiskLevel.Medium, RiskLevel.High),
        [RiskLikelihood.Rare] = Row(RiskLevel.Low, RiskLevel.Low, RiskLevel.Low, RiskLevel.Medium),
    };

    private RiskRating(RiskLikelihood likelihood, RiskImpact impact)
    {
        Likelihood = likelihood;
        Impact = impact;
    }

    /// <summary>
    /// Gets how probable the risk is during the project.
    /// </summary>
    public RiskLikelihood Likelihood { get; }

    /// <summary>
    /// Gets how much extra effort it costs if it happens.
    /// </summary>
    public RiskImpact Impact { get; }

    /// <summary>
    /// Gets how much the risk deserves attention. An impact entered in man-hours does not change it.
    /// </summary>
    public RiskLevel Level => Levels[Likelihood][Impact];

    /// <summary>
    /// Creates a rating.
    /// </summary>
    /// <param name="likelihood">How probable the risk is.</param>
    /// <param name="impact">How much extra effort it costs if it happens.</param>
    /// <returns>The rating.</returns>
    public static RiskRating Create(RiskLikelihood likelihood, RiskImpact impact)
    {
        ArgumentNullException.ThrowIfNull(likelihood);
        ArgumentNullException.ThrowIfNull(impact);
        return new RiskRating(likelihood, impact);
    }

    /// <inheritdoc />
    protected override IEnumerable<object?> GetEqualityComponents()
    {
        yield return Likelihood;
        yield return Impact;
    }

    private static Dictionary<RiskImpact, RiskLevel> Row(RiskLevel minor, RiskLevel moderate, RiskLevel major, RiskLevel severe) => new()
    {
        [RiskImpact.Minor] = minor,
        [RiskImpact.Moderate] = moderate,
        [RiskImpact.Major] = major,
        [RiskImpact.Severe] = severe,
    };
}

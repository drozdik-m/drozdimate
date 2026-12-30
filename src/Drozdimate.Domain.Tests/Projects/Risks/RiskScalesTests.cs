using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Templates;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Domain.Tests.Projects.Risks;

/// <summary>
/// The scales of the matrix and the level of each of its cells.
/// </summary>
public class RiskScalesTests
{
    /// <summary>
    /// Gets every cell of the matrix with its level, as in the table of the spec (FR-010).
    /// </summary>
    public static TheoryData<string, string, string> Cells => new()
    {
        { "likely", "minor", "low" },
        { "likely", "moderate", "medium" },
        { "likely", "major", "high" },
        { "likely", "severe", "high" },
        { "possible", "minor", "low" },
        { "possible", "moderate", "medium" },
        { "possible", "major", "high" },
        { "possible", "severe", "high" },
        { "unlikely", "minor", "low" },
        { "unlikely", "moderate", "low" },
        { "unlikely", "major", "medium" },
        { "unlikely", "severe", "high" },
        { "rare", "minor", "low" },
        { "rare", "moderate", "low" },
        { "rare", "major", "low" },
        { "rare", "severe", "medium" },
    };

    [Fact]
    public void The_likelihoods_have_their_stored_names_and_probabilities()
    {
        // Act
        var likelihoods = RiskLikelihood.GetAll().OrderBy(e => e.Probability).Select(e => (e.Name.Key, e.Probability));

        // Assert: the percentages of FR-008
        Assert.Equal([("rare", 0.05m), ("unlikely", 0.20m), ("possible", 0.40m), ("likely", 0.70m)], likelihoods);
    }

    [Fact]
    public void The_impacts_have_their_stored_names_and_shares()
    {
        // Act
        var impacts = RiskImpact.GetAll().OrderBy(e => e.ProjectShare).Select(e => (e.Name.Key, e.ProjectShare));

        // Assert: the percentages of FR-009
        Assert.Equal([("minor", 0.01m), ("moderate", 0.03m), ("major", 0.10m), ("severe", 0.25m)], impacts);
    }

    [Fact]
    public void The_responses_have_their_stored_names()
    {
        // Act
        var names = RiskResponse.GetAll().Select(e => e.Name.Key);

        // Assert
        Assert.Equal(["accept", "avoid", "reduce", "transfer"], names.Order());
    }

    [Theory]
    [MemberData(nameof(Cells))]
    public void Every_cell_has_its_level(string likelihood, string impact, string expected)
    {
        // Act
        var rating = Rating(likelihood, impact);

        // Assert
        Assert.Equal((likelihood, impact, expected), (rating.Likelihood.Name.Key, rating.Impact.Name.Key, rating.Level.Name.Key));
    }

    [Theory]
    [MemberData(nameof(Cells))]
    public void The_level_agrees_with_the_limits_people_read_in_the_settings(string likelihood, string impact, string expected)
    {
        // Arrange
        var rating = Rating(likelihood, impact);

        // Act: below 1 % of the expected effort is low, up to 3 % is medium
        var share = rating.Likelihood.Probability * rating.Impact.ProjectShare;
        var level = share switch
        {
            < 0.01m => RiskLevel.Low,
            <= 0.03m => RiskLevel.Medium,
            _ => RiskLevel.High,
        };

        // Assert
        Assert.Equal(expected, level.Name.Key);
    }

    [Fact]
    public void Equality_of_ratings_compares_both_values()
    {
        // Arrange
        var a = RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major);
        var b = RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major);
        var c = RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Minor);

        // Act & Assert
        EqualityAssert.TestEqualityComparer(comparer: a, a, b, c);
        EqualityAssert.TestEqualityOperators<ValueObject>(a, b, c);
    }

    private static RiskRating Rating(string likelihood, string impact)
        => RiskRating.Create(
            RiskLikelihood.GetAll().Single(e => e.Name.Key == likelihood),
            RiskImpact.GetAll().Single(e => e.Name.Key == impact));
}

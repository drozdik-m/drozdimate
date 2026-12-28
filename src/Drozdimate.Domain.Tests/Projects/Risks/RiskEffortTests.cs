using Drozdimate.Domain.Projects.Risks;

namespace Drozdimate.Domain.Tests.Projects.Risks;

/// <summary>
/// What one risk would cost, alone and weighted by its likelihood.
/// </summary>
public class RiskEffortTests
{
    /// <summary>
    /// Gets the rows of the table in the spec (FR-015), and a project that is estimated with 0 man-hours.
    /// </summary>
    public static TheoryData<double?, string?, string?, double?, double?, double?> Rows => new()
    {
        { 1000, "possible", "major", null, 100, 40 },
        { 1000, "possible", "major", 120, 120, 48 },
        { 1000, "rare", "severe", null, 250, 12.5 },
        { 1000, "likely", "minor", null, 10, 7 },
        { 1000, "unlikely", "moderate", 0, 0, 0 },
        { 1000, null, null, 120, 120, null },
        { null, "possible", "major", null, null, null },
        { null, "possible", "major", 120, 120, 48 },
        { 1000, null, null, null, null, null },
        { 0, "possible", "major", null, 0, 0 },
    };

    [Theory]
    [MemberData(nameof(Rows))]
    public void The_impact_and_the_expected_extra_effort_follow_the_table(double? projectEffort, string? likelihood, string? impact, double? impactMh, double? expectedImpact, double? expectedEffort)
    {
        // Arrange
        var risk = RiskSamples.Rate(RiskSamples.TreeWithRisks().Project, "R1", likelihood, impact, (decimal?)impactMh);

        // Act
        var effort = risk.EffortIn(projectEffort);

        // Assert
        AssertClose(expectedImpact, effort.Impact);
        AssertClose(expectedEffort, effort.Expected);
    }

    [Fact]
    public void The_numbers_are_not_rounded()
    {
        // Arrange
        var risk = RiskSamples.Rate(RiskSamples.TreeWithRisks().Project, "R1", "rare", "minor");

        // Act
        var effort = risk.EffortIn(333);

        // Assert
        AssertClose(3.33, effort.Impact);
        AssertClose(0.1665, effort.Expected);
    }

    private static void AssertClose(double? expected, double? actual)
    {
        Assert.Equal(expected is null, actual is null);
        Assert.Equal(expected ?? 0, actual ?? 0, tolerance: 1e-9);
    }
}

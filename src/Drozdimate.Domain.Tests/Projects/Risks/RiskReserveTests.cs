using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.WorkItems;

namespace Drozdimate.Domain.Tests.Projects.Risks;

/// <summary>
/// The effort to keep aside for all risks together.
/// </summary>
public class RiskReserveTests
{
    [Fact]
    public void The_risks_of_the_table_in_the_spec_give_its_reserve()
    {
        // Arrange: rows 1 to 6 of FR-015
        var project = EstimatedTree(1000).Project;
        RiskSamples.Add(project, "R1", "R2", "R3", "R4", "R5", "R6");
        RiskSamples.Rate(project, "R1", "possible", "major");
        RiskSamples.Rate(project, "R2", "possible", "major", 120);
        RiskSamples.Rate(project, "R3", "rare", "severe");
        RiskSamples.Rate(project, "R4", "likely", "minor");
        RiskSamples.Rate(project, "R5", "unlikely", "moderate", 0);
        RiskSamples.Rate(project, "R6", null, null, 120);

        // Act
        var reserve = project.CalculateRiskReserve();

        // Assert
        AssertReserve(reserve, riskCount: 6, notRated: 1, withoutImpact: 0, effort: 107.5);
    }

    [Fact]
    public void With_nothing_estimated_only_risks_with_a_known_impact_count()
    {
        // Arrange: rows 7 and 8 of FR-015, and one risk without a rating
        var project = RiskSamples.TreeWithRisks().Project;
        RiskSamples.Rate(project, "R1", "possible", "major");
        RiskSamples.Rate(project, "R2", "possible", "major", 120);

        // Act
        var reserve = project.CalculateRiskReserve();

        // Assert
        AssertReserve(reserve, riskCount: 3, notRated: 1, withoutImpact: 1, effort: 48);
    }

    [Fact]
    public void The_reserve_adds_exact_numbers_instead_of_rounded_ones()
    {
        // Arrange: each risk is 0.04 MH, which would be shown as 0.0
        var project = EstimatedTree(1000).Project;
        foreach (var risk in RiskSamples.Add(project, "R1", "R2", "R3"))
        {
            RiskSamples.Rate(project, risk.Text.Value, "possible", "minor", 0.1m);
        }

        // Act
        var reserve = project.CalculateRiskReserve();

        // Assert
        AssertReserve(reserve, riskCount: 3, notRated: 0, withoutImpact: 0, effort: 0.12);
    }

    [Fact]
    public void Risks_that_cost_nothing_give_0_instead_of_no_reserve()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        RiskSamples.Rate(project, "R1", "likely", "severe", 0);

        // Act
        var reserve = project.CalculateRiskReserve();

        // Assert
        AssertReserve(reserve, riskCount: 3, notRated: 2, withoutImpact: 0, effort: 0);
    }

    [Fact]
    public void Without_a_risk_that_counts_there_is_no_reserve()
    {
        // Arrange
        var (empty, notRated, notEstimated) = (RiskSamples.EmptyTree().Project, RiskSamples.TreeWithRisks().Project, RiskSamples.TreeWithRisks().Project);
        foreach (var text in new[] { "R1", "R2", "R3" })
        {
            RiskSamples.Rate(notRated, text, null, null, 8);
            RiskSamples.Rate(notEstimated, text, "likely", "severe");
        }

        // Act & Assert
        AssertReserve(empty.CalculateRiskReserve(), riskCount: 0, notRated: 0, withoutImpact: 0, effort: null);
        AssertReserve(notRated.CalculateRiskReserve(), riskCount: 3, notRated: 3, withoutImpact: 0, effort: null);
        AssertReserve(notEstimated.CalculateRiskReserve(), riskCount: 3, notRated: 0, withoutImpact: 3, effort: null);
    }

    [Fact]
    public void Risks_change_no_total_of_the_project()
    {
        // Arrange
        var tree = EstimatedTree(1000);
        var (project, area) = (tree.Project, tree.Design);
        var before = (project.CalculateEffort(), project.CalculateAreaEffort(area));

        // Act
        RiskSamples.Add(project, "R1");
        RiskSamples.Complete(tree, "R1");

        // Assert
        Assert.Equal(before, (project.CalculateEffort(), project.CalculateAreaEffort(area)));
    }

    /// <summary>
    /// The project of <see cref="RiskSamples.EmptyTree"/> with one estimated item, so its expected effort is a round number.
    /// </summary>
    private static WorkItemTree EstimatedTree(decimal manHours)
    {
        var tree = RiskSamples.EmptyTree();
        tree.SetEstimate("B", WorkItemTree.Estimate(manHours, manHours, manHours));
        return tree;
    }

    private static void AssertReserve(RiskReserve reserve, int riskCount, int notRated, int withoutImpact, double? effort)
    {
        Assert.Equal((riskCount, notRated, withoutImpact), (reserve.RiskCount, reserve.NotRatedCount, reserve.WithoutImpactCount));
        Assert.Equal(effort is null, reserve.Effort is null);
        Assert.Equal(effort ?? 0, reserve.Effort ?? 0, tolerance: 1e-9);
    }
}

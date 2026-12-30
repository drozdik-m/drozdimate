using System.Globalization;
using Drozdimate.Domain.Projects;
using static Drozdimate.Domain.Tests.Projects.Summary.SummarySamples;

namespace Drozdimate.Domain.Tests.Projects.Summary;

/// <summary>
/// The work items and risks that could blow up (specs/015-project-summary, FR-013 to FR-016).
/// </summary>
public class StandoutTests
{
    [Theory]
    [InlineData(10, 20, 60, true)]
    [InlineData(180, 200, 220, false)]
    [InlineData(1, 2, 21, false)]
    [InlineData(20, 30, 50, false)]
    [InlineData(15, 30, 45, true)]
    public void A_work_item_stands_out_when_its_gap_is_wide_for_the_project_and_for_itself(double optimistic, double mostLikely, double pessimistic, bool standsOut)
    {
        // Arrange: the table of FR-016
        var project = ProjectWith(100);
        AddItem(project, 1, "A", Mh(optimistic), Mh(mostLikely), Mh(pessimistic));
        FillUpTo1000(project);

        // Act
        var items = project.CalculateSummary().WorkItemsThatStandOut;

        // Assert
        Assert.Equal(standsOut ? ["A"] : [], items.Select(e => e.Item.Name.Value));
        Assert.All(items, e => Assert.Equal((pessimistic - optimistic) / 10, e.ShareOfProject, tolerance: 1e-6));
    }

    [Fact]
    public void Work_items_are_listed_by_their_gap_and_equal_ones_in_the_order_of_their_section()
    {
        // Arrange: the second area is moved to the front, and the gap of A and D is the same number from other decimals
        var project = ProjectWith(50, 50);
        AddItem(project, 1, "A", 0.1m, 10, 70.4m);
        AddItem(project, 1, "B", 0, 10, 90);
        AddItem(project, 1, "C");
        AddItem(project, 2, "D", 0.3m, 10, 70.6m);
        project.MoveArea(project.Areas.Last().Id, 1, project.AreasConcurrencyToken);

        // Act
        var items = project.CalculateSummary().WorkItemsThatStandOut;

        // Assert
        Assert.Equal(["B", "D", "A"], items.Select(e => e.Item.Name.Value));
        Assert.Equal([90, 70.3, 70.3], items.Select(e => Math.Round(e.Gap, 6)));
    }

    [Theory]
    [InlineData("possible", "moderate", null, "12.0")]
    [InlineData("likely", "minor", null, null)]
    [InlineData("possible", "minor", 25.0, "10.0")]
    [InlineData("possible", "minor", 24.99, null)]
    [InlineData("likely", "severe", 0.0, null)]
    [InlineData(null, null, 500.0, null)]
    public void A_risk_stands_out_from_1_percent_of_the_project(string? likelihood, string? impact, double? impactMh, string? expected)
    {
        // Arrange: "Risks that stand out" of the cases both sides test
        var project = ProjectOf1000();
        AddRisk(project, "R1", likelihood, impact, impactMh is not null ? Mh(impactMh.Value) : null);

        // Act
        var risks = project.CalculateSummary().RisksThatStandOut;

        // Assert
        Assert.Equal(expected is not null ? [expected] : [], risks.Select(e => Shown(e.Expected)));
    }

    [Fact]
    public void Risks_are_listed_by_their_expected_extra_effort_and_equal_ones_in_their_order()
    {
        // Arrange: R1 and R3 both expect 40 MH
        var project = ProjectOf1000();
        AddRisk(project, "R1", "possible", "major");
        AddRisk(project, "R2", "likely", "major");
        AddRisk(project, "R3", "possible", "severe", 100);

        // Act
        var risks = project.CalculateSummary().RisksThatStandOut;

        // Assert
        Assert.Equal(["R2: 70.0 of 100.0, 7.0 %", "R1: 40.0 of 100.0, 4.0 %", "R3: 40.0 of 100.0, 4.0 %"], risks.Select(e
            => string.Create(CultureInfo.InvariantCulture, $"{e.Risk.Text.Value}: {Shown(e.Expected)} of {Shown(e.Impact)}, {Shown(e.ShareOfProject)} %")));
    }

    [Fact]
    public void Nothing_stands_out_without_an_expected_effort()
    {
        // Arrange
        var (nothingEstimated, noEffort) = (ProjectWith(100), ProjectWith(100));
        AddItem(nothingEstimated, 1, "A");
        AddItem(noEffort, 1, "A", 0, 0, 0);
        AddRisk(nothingEstimated, "R1", "likely", "severe", 500);
        AddRisk(noEffort, "R1", "likely", "severe", 500);

        // Act & Assert
        Assert.All([nothingEstimated, noEffort], e =>
        {
            var summary = e.CalculateSummary();
            Assert.Empty(summary.WorkItemsThatStandOut);
            Assert.Empty(summary.RisksThatStandOut);
        });
    }

    /// <summary>
    /// Adds an item without a gap, so the expected effort of the project is 1000 MH.
    /// </summary>
    private static void FillUpTo1000(Project project)
    {
        var missing = 1000 - (project.CalculateEffort().Effort?.Expected ?? 0);
        var rest = Mh(missing);
        AddItem(project, 1, "Rest", rest, rest, rest);
    }
}

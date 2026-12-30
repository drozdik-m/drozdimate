using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Summary;
using static Drozdimate.Domain.Tests.Projects.Summary.SummarySamples;

namespace Drozdimate.Domain.Tests.Projects.Summary;

/// <summary>
/// The numbers for the client and the possible risk range (specs/015-project-summary, FR-010 and FR-011).
/// </summary>
public class FinalNumbersTests
{
    [Theory]
    [InlineData(0)]
    [InlineData(20)]
    [InlineData(100)]
    public void The_warranty_raises_the_number_and_both_ends_of_its_range(int percent)
    {
        // Arrange
        var project = ProjectWith(100);
        AddItem(project, 1, "A", 100, 200, 600);
        project.ChangeWarranty(Warranty.CreateOrThrow(percent), project.WarrantyConcurrencyToken);
        var effort = project.CalculateEffort().Effort;
        Assert.NotNull(effort);

        // Act
        var summary = project.CalculateSummary();

        // Assert
        var factor = 1 + (percent / 100d);
        Assert.Equal(new FinalNumber(effort.Expected, effort.Low, effort.High), summary.FinalWithoutWarranty);
        Assert.Equal(new FinalNumber(effort.Expected * factor, effort.Low * factor, effort.High * factor), summary.FinalWithWarranty);
    }

    [Fact]
    public void Without_an_estimate_there_are_no_final_numbers_and_no_cases()
    {
        // Arrange: an impact in man-hours counts in the reserve also without an estimate
        var project = ProjectWith(100);
        AddItem(project, 1, "Not estimated");
        AddRisk(project, "R1", "possible", "major", 100);

        // Act
        var summary = project.CalculateSummary();

        // Assert
        Assert.Equal((null, null), (summary.FinalWithoutWarranty, summary.FinalWithWarranty));
        Assert.Equal(40, summary.Risks.Reserve.Effort);
        Assert.Null(summary.Risks.ReserveShare);
        Assert.Empty(summary.Risks.Cases);
    }

    [Fact]
    public void The_cases_add_the_risks_to_both_final_numbers_without_raising_the_warranty()
    {
        // Arrange: "Risk range" of the cases both sides test
        var project = ProjectOf1000();
        AddRisk(project, "R1", "possible", "moderate");
        AddRisk(project, "R5", "likely", "severe", 0);
        AddRisk(project, "R6", null, null, 500);

        // Act
        var risks = project.CalculateSummary().Risks;

        // Assert
        Assert.Equal(
            [
                (RiskCaseKind.NoneHappens, "0.0", "1000.0", "1200.0"),
                (RiskCaseKind.OnAverage, "12.0", "1012.0", "1212.0"),
                (RiskCaseKind.AllHappen, "30.0", "1030.0", "1230.0"),
            ],
            risks.Cases.Select(e => (e.Kind, Shown(e.ExtraEffort), Shown(e.WithoutWarranty), Shown(e.WithWarranty))));
        Assert.Equal((3, 1), (risks.Reserve.RiskCount, risks.Reserve.NotRatedCount));
        Assert.Equal(1.2, risks.ReserveShare ?? 0, tolerance: 1e-9);
    }

    [Fact]
    public void Without_a_risk_that_counts_there_are_no_cases()
    {
        // Arrange
        var (without, notRated) = (ProjectOf1000(), ProjectOf1000());
        AddRisk(notRated, "R1", null, null, 500);

        // Act & Assert
        Assert.All([without, notRated], e => Assert.Empty(e.CalculateSummary().Risks.Cases));
        Assert.All([without, notRated], e => Assert.Null(e.CalculateSummary().Risks.ReserveShare));
    }

    [Fact]
    public void Every_level_has_its_number_of_risks()
    {
        // Arrange
        var project = ProjectOf1000();
        AddRisk(project, "R1", "likely", "severe", 0);
        AddRisk(project, "R2", "possible", "major");
        AddRisk(project, "R3", "rare", "severe");
        AddRisk(project, "R4");

        // Act
        var counts = project.CalculateSummary().Risks.CountByLevel;

        // Assert
        Assert.Equal((0, 1, 2), (counts[RiskLevel.Low], counts[RiskLevel.Medium], counts[RiskLevel.High]));
    }

    [Fact]
    public void A_project_of_0_MH_has_final_numbers_of_0()
    {
        // Arrange
        var project = ProjectWith(100);
        AddItem(project, 1, "A", 0, 0, 0);
        AddRisk(project, "R1", "possible", "major", 100);

        // Act
        var summary = project.CalculateSummary();

        // Assert
        Assert.Equal((new FinalNumber(0, 0, 0), new FinalNumber(0, 0, 0)), (summary.FinalWithoutWarranty, summary.FinalWithWarranty));
        Assert.Null(summary.Risks.ReserveShare);
        Assert.Equal([0, 40, 100], summary.Risks.Cases.Select(e => e.WithWarranty));
    }
}

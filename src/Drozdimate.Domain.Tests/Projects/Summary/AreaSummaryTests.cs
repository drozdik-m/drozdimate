using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.Summary;
using static Drozdimate.Domain.Tests.Projects.Summary.SummarySamples;

namespace Drozdimate.Domain.Tests.Projects.Summary;

/// <summary>
/// The table by area: its numbers, shares and statuses (specs/015-project-summary, FR-006 to FR-009).
/// </summary>
public class AreaSummaryTests
{
    [Fact]
    public void An_area_adds_up_the_three_numbers_of_its_estimated_leaves()
    {
        // Arrange
        var project = ProjectWith(60, 40);
        AddItem(project, 1, "A", 1, 2, 6);
        AddItem(project, 1, "B", 2.5m, 3, 8);
        AddItem(project, 1, "Not estimated");
        AddItem(project, 2, "C", 4, 4, 4);

        // Act
        var summary = project.CalculateSummary();

        // Assert
        var area = summary.Areas[0];
        Assert.Equal(new EffortNumbers(3.5, 5, 14, 6.25), area.Numbers);
        Assert.Equal(7.5, area.Numbers?.Average);
        Assert.Equal((3, 2), (area.Total.LeafCount, area.Total.EstimatedLeafCount));
        Assert.Equal(["Area 1", "Area 2"], summary.Areas.Select(e => e.Area.Name.Value));
    }

    [Theory]
    [InlineData(0, 0, 0, 0, 0)]
    [InlineData(20, 20, 40, 120, 50)]
    [InlineData(100, 100, 200, 600, 250)]
    public void The_warranty_is_its_percentage_in_every_column(int warranty, double min, double mostLikely, double max, double expected)
    {
        // Arrange
        var project = ProjectWith(100);
        AddItem(project, 1, "A", 100, 200, 600);
        project.ChangeWarranty(Warranty.CreateOrThrow(warranty), project.WarrantyConcurrencyToken);

        // Act
        var summary = project.CalculateSummary();

        // Assert
        Assert.Equal(new EffortNumbers(100, 200, 600, 250), summary.WithoutWarranty);
        AssertNumbers(new EffortNumbers(min, mostLikely, max, expected), summary.Warranty);
        AssertNumbers(new EffortNumbers(100 + min, 200 + mostLikely, 600 + max, 250 + expected), summary.WithWarranty);
    }

    [Theory]
    [InlineData(13.04, ShareStatus.OnTarget, 3.0)]
    [InlineData(13.05, ShareStatus.BitOff, 3.1)]
    [InlineData(7.0, ShareStatus.OnTarget, -3.0)]
    [InlineData(6.9, ShareStatus.BitOff, -3.1)]
    [InlineData(20.04, ShareStatus.BitOff, 10.0)]
    [InlineData(20.05, ShareStatus.FarOff, 10.1)]
    [InlineData(10.0, ShareStatus.OnTarget, 0.0)]
    public void The_status_follows_from_the_rounded_difference(double share, ShareStatus status, double difference)
    {
        // Arrange: a project of 100 MH, so MH are percent
        var project = ProjectWith(10, 90);
        AddExact(project, 1, Mh(share));
        AddExact(project, 2, 100 - Mh(share));

        // Act
        var area = project.CalculateSummary().Areas[0];

        // Assert
        Assert.Equal(share, area.ActualShare ?? 0, tolerance: 1e-9);
        Assert.Equal((status, difference), (area.Status, area.Difference));
    }

    [Fact]
    public void No_area_is_judged_while_the_targets_do_not_total_100_percent()
    {
        // Arrange
        var project = ProjectWith(10, 80);
        AddExact(project, 1, 13.05m);
        AddExact(project, 2, 86.95m);

        // Act
        var area = project.CalculateSummary().Areas[0];

        // Assert
        Assert.Equal(13.05, area.ActualShare ?? 0, tolerance: 1e-9);
        Assert.Equal((null, null), (area.Status, area.Difference));
    }

    [Fact]
    public void An_area_without_an_estimate_has_no_numbers_and_the_others_are_still_judged()
    {
        // Arrange
        var project = ProjectWith(70, 20, 10);
        AddExact(project, 1, 100);
        AddItem(project, 2, "Not estimated");

        // Act
        var areas = project.CalculateSummary().Areas;

        // Assert
        Assert.Equal((100.0, ShareStatus.FarOff), (areas[0].ActualShare, areas[0].Status));
        Assert.All(areas.Skip(1), e => Assert.Equal((null, null, null, null), (e.Numbers, e.ActualShare, e.Status, e.Difference)));
        Assert.Equal([new EffortTotal(1, 0, null), new EffortTotal(0, 0, null)], areas.Skip(1).Select(e => e.Total));
    }

    [Fact]
    public void A_project_of_0_MH_has_numbers_but_no_shares()
    {
        // Arrange
        var project = ProjectWith(100);
        AddExact(project, 1, 0);

        // Act
        var summary = project.CalculateSummary();

        // Assert
        Assert.Equal(new EffortNumbers(0, 0, 0, 0), summary.Areas[0].Numbers);
        Assert.Equal((null, null), (summary.Areas[0].ActualShare, summary.Areas[0].Status));
        Assert.Equal(new EffortNumbers(0, 0, 0, 0), summary.WithWarranty);
    }

    [Fact]
    public void Without_an_estimate_there_are_no_total_rows()
    {
        // Arrange
        var project = ProjectWith(100);
        AddItem(project, 1, "Not estimated");

        // Act
        var summary = project.CalculateSummary();

        // Assert
        Assert.Equal((null, null, null), (summary.WithoutWarranty, summary.Warranty, summary.WithWarranty));
        Assert.Equal(new EffortTotal(1, 0, null), summary.Total);
        Assert.Empty(ProjectWith().CalculateSummary().Areas);
    }

    private static void AddExact(Project project, int area, decimal effort) => AddItem(project, area, $"Exactly {effort}", effort, effort, effort);

    private static void AssertNumbers(EffortNumbers expected, EffortNumbers? actual)
    {
        Assert.NotNull(actual);
        Assert.Equal(expected.Min, actual.Min, tolerance: 1e-9);
        Assert.Equal(expected.MostLikely, actual.MostLikely, tolerance: 1e-9);
        Assert.Equal(expected.Max, actual.Max, tolerance: 1e-9);
        Assert.Equal(expected.Expected, actual.Expected, tolerance: 1e-9);
    }
}

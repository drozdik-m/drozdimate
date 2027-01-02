using System.Globalization;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Summary;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using static Drozdimate.Domain.Tests.Projects.Summary.SummarySamples;
using static Drozdimate.Domain.Tests.Projects.Variants.VariantSamples;

namespace Drozdimate.Domain.Tests.Projects.Summary;

/// <summary>
/// The summary of one variant (specs/018-modules-variants, FR-025, FR-033 and FR-034). <c>projectSummary.test.ts</c> has the same cases.
/// </summary>
public class VariantSummaryTests
{
    [Theory]
    [InlineData("Basic user", 3, "32.0: 27 to 37", "38.4: 33 to 44", "3.2", "5.3", "Profile picture|Single sign-on")]
    [InlineData("Full user management", 5, "56.0: 49 to 63", "67.2: 59 to 76", "5.6", "10.2", "Single sign-on")]
    [InlineData(null, 6, "78.0: 67 to 89", "93.6: 81 to 106", "7.8", "11.1", "")]
    public void The_example_project_has_the_numbers_of_the_specification(
        string? variant,
        int leafCount,
        string final,
        string finalWithWarranty,
        string impactOfFirstRisk,
        string reserve,
        string leftOutModules)
    {
        // Arrange
        var tree = UserAccounts();
        var variantId = variant is not null ? Variant(tree.Project, variant).Id : (Guid?)null;

        // Act
        var summary = tree.Project.CalculateSummary(variantId);

        // Assert
        Assert.Equal((leafCount, leafCount), (summary.Total.LeafCount, summary.Total.EstimatedLeafCount));
        Assert.Equal((final, finalWithWarranty), (WithRange(summary.FinalWithoutWarranty), WithRange(summary.FinalWithWarranty)));
        Assert.Equal(impactOfFirstRisk, Shown(RiskSamples.Find(tree.Project, "R1").EffortIn(summary.Total.Effort?.Expected).Impact));
        Assert.Equal(reserve, Shown(summary.Risks.Reserve.Effort));
        Assert.Equal(leftOutModules, string.Join('|', summary.Content.LeftOutModules.Select(e => e.Name.Value)));
    }

    [Fact]
    public void Everything_in_the_summary_comes_from_the_entries_of_the_variant()
    {
        // Arrange
        var tree = UserAccounts();

        // Act
        var summary = tree.Project.CalculateSummary(Variant(tree.Project, "Basic user").Id);

        // Assert
        Assert.Equal(["User accounts", "Database tables", "Login page", "Logout"], summary.WorkItems.Select(e => e.Item.Name.Value));
        Assert.True(summary.WorkItems[0].IsBranch);
        Assert.Equal(3, summary.WorkItems[0].LeafCount);
        Assert.Equal(3, summary.Areas[0].Total.LeafCount);
        Assert.Equal(32, summary.Areas[0].Numbers?.Expected ?? 0, tolerance: 1e-9);
        Assert.Equal(["R1", "R3"], summary.Content.Risks.Select(e => e.Text.Value));
        Assert.Equal(2, summary.Risks.Reserve.RiskCount);
        Assert.Equal(2, summary.Risks.CountByLevel.Values.Sum());
        Assert.Equal(["Login page"], summary.WorkItemsThatStandOut.Select(e => e.Item.Name.Value));
        Assert.Equal(["R3", "R1"], summary.RisksThatStandOut.Select(e => e.Risk.Text.Value));
    }

    [Fact]
    public void An_area_without_work_in_the_variant_stays_without_numbers()
    {
        // Arrange: all of "Build" is in a module that the variant leaves out
        var tree = UserAccounts();
        tree.AddAll(tree.Build, "Server");
        tree.SetEstimate("Server", WorkItemTree.Estimate(1, 2, 3));
        Assign(tree, "Server", "Single sign-on");

        // Act
        var area = tree.Project.CalculateSummary(Variant(tree.Project, "Basic user").Id).Areas[1];

        // Assert
        Assert.Equal((0, null, null, null), (area.Total.LeafCount, area.Numbers, area.ActualShare, area.Status));
    }

    [Fact]
    public void A_variant_without_an_estimate_has_no_numbers()
    {
        // Arrange
        var project = ProjectOf1000();
        AddModules(project, "M1");
        project.AssignWorkItem(project.WorkBreakdown!.Items.Single().Id, Module(project, "M1").Id, project.WorkBreakdown.Items.Single().ModuleConcurrencyToken);
        AddItem(project, 1, "Not estimated");
        AddRisk(project, "R1", "possible", "major");
        var variant = AddVariant(project, "V");

        // Act
        var summary = project.CalculateSummary(variant.Id);

        // Assert
        Assert.Equal((1, 0, null), (summary.Total.LeafCount, summary.Total.EstimatedLeafCount, summary.Total.Effort));
        Assert.Equal((null, null), (summary.FinalWithoutWarranty, summary.FinalWithWarranty));
        Assert.Equal((1, null), (summary.Risks.Reserve.WithoutImpactCount, summary.Risks.Reserve.Effort));
        Assert.Empty(summary.Risks.Cases);
    }

    [Fact]
    public void All_work_has_the_numbers_of_a_project_without_modules()
    {
        // Arrange: the same project before anyone added a module
        var tree = UserAccounts();
        BoundarySamples.Add(tree.Project, BoundaryType.Assumption, "A1");
        var plan = PlanOf(tree.Project);
        var withModules = tree.Project.CalculateSummary();
        foreach (var module in plan.Modules.ToList())
        {
            tree.Project.RemoveModule(module.Id, tree.Project.CountEntries(module.Id));
        }

        // Act
        var withoutModules = tree.Project.CalculateSummary();

        // Assert
        Assert.Empty(plan.Modules);
        Assert.Equal(withoutModules.Areas, withModules.Areas);
        Assert.Equal(withoutModules.WorkItems, withModules.WorkItems);
        Assert.Equal(
            (withoutModules.Total, withoutModules.WithWarranty, withoutModules.FinalWithWarranty, withoutModules.Risks.Reserve),
            (withModules.Total, withModules.WithWarranty, withModules.FinalWithWarranty, withModules.Risks.Reserve));
        Assert.Equal(withoutModules.Risks.Cases, withModules.Risks.Cases);
        Assert.Equal(withoutModules.WorkItemsThatStandOut, withModules.WorkItemsThatStandOut);
        Assert.Equal(withoutModules.RisksThatStandOut, withModules.RisksThatStandOut);

        // Only the new to-do looks at the modules
        Assert.Equal(withoutModules.Todos, withModules.Todos.Where(e => e.Kind != SummaryTodoKind.DescribeModules));
    }

    private static string WithRange(FinalNumber? number)
        => number is not null ? string.Create(CultureInfo.InvariantCulture, $"{Shown(number.Expected)}: {number.Low:0} to {number.High:0}") : "none";
}

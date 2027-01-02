using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;
using static Drozdimate.Domain.Tests.Projects.Variants.VariantSamples;

namespace Drozdimate.Domain.Tests.Projects.Variants;

/// <summary>
/// Which entries a variant contains (specs/018-modules-variants, FR-024). <c>variantContent.test.ts</c> has the same cases.
/// </summary>
public class VariantContentTests
{
    [Fact]
    public void All_work_contains_everything_and_leaves_out_nothing()
    {
        // Arrange
        var tree = Accounts();
        RiskSamples.Add(tree.Project, "R1");
        AssignRisk(tree.Project, "R1", "M2");
        AssignBoundary(tree.Project, BoundarySamples.Add(tree.Project, BoundaryType.Constraint, "C1")[0], "M2");

        // Act
        var content = tree.Project.ContentOf(null);

        // Assert
        Assert.Null(content.Variant);
        Assert.Equal(tree.Breakdown.Items.Count(), WorkItems(tree, content).Count);
        Assert.Equal((1, 1, 0), (content.Risks.Count, content.Boundaries.Count, content.LeftOutModules.Count));
    }

    [Theory]
    [InlineData("", "Accounts Tables")]
    [InlineData("M1", "Accounts Login Tables")]
    [InlineData("M2", "Accounts Alone Crop Picture Tables Upload")]
    [InlineData("M1 M2", "Accounts Alone Crop Login Picture Tables Upload")]
    public void Leaves_follow_their_module_and_branches_the_leaves_below_them(string modules, string expected)
    {
        // Arrange
        var tree = Accounts();
        var variant = AddVariant(tree.Project, "V", modules.Split(' ', StringSplitOptions.RemoveEmptyEntries));

        // Act
        var content = tree.Project.ContentOf(variant.Id);

        // Assert
        Assert.Same(variant, content.Variant);
        Assert.Equal(expected, string.Join(' ', WorkItems(tree, content)));
    }

    [Fact]
    public void A_branch_whose_leaves_are_all_outside_is_left_out_with_the_estimate_it_keeps()
    {
        // Arrange: the branch itself has no module
        var tree = new WorkItemTree("Branch");
        tree.SetEstimate("Branch", WorkItemTree.Estimate(5, 5, 5));
        tree.Project.AddWorkItem(tree.Design, tree["Branch"].Id, WorkItemTree.Name("Leaf"));
        AddModules(tree.Project, "M1");
        Assign(tree, "Leaf", "M1");
        var variant = AddVariant(tree.Project, "V");

        // Act & Assert
        Assert.Empty(WorkItems(tree, tree.Project.ContentOf(variant.Id)));
        var summary = tree.Project.CalculateSummary(variant.Id);
        Assert.Equal((0, null), (summary.Total.LeafCount, summary.Total.Effort));
    }

    [Theory]
    [InlineData("M1", "none|follows|follows, its own does not count|linked to a mixed branch")]
    [InlineData("M2", "none|own|linked to work without a module|linked to a mixed branch|linked to a mixed branch, own")]
    public void A_risk_is_in_it_by_the_module_it_follows_or_else_by_its_own(string module, string expected)
    {
        // Arrange: a branch with items of different modules has none to follow
        var tree = Accounts();
        AddRisk(tree, "none");
        AddRisk(tree, "own", moduleName: "M2");
        AddRisk(tree, "follows", "Login");
        AddRisk(tree, "follows, its own does not count", "Login", "M2");
        AddRisk(tree, "linked to work without a module", "Tables", "M2");
        AddRisk(tree, "linked to a mixed branch", "Accounts");
        AddRisk(tree, "linked to a mixed branch, own", "Accounts", "M2");
        var variant = AddVariant(tree.Project, "V", module);

        // Act & Assert
        Assert.Equal(expected.Split('|'), tree.Project.ContentOf(variant.Id).Risks.Select(e => e.Text.Value));
    }

    [Fact]
    public void A_risk_stays_when_its_work_item_is_outside_without_a_module_of_its_own()
    {
        // Arrange
        var tree = new WorkItemTree("Branch", " Leaf");
        AddModules(tree.Project, "M1");
        Assign(tree, "Leaf", "M1");
        AddRisk(tree, "linked", "Branch");
        var variant = AddVariant(tree.Project, "V");

        // Act
        var content = tree.Project.ContentOf(variant.Id);

        // Assert
        Assert.False(content.HasWorkItem(tree["Branch"].Id));
        Assert.Equal("linked", Assert.Single(content.Risks).Text.Value);
    }

    [Fact]
    public void Boundaries_follow_their_own_module()
    {
        // Arrange
        var project = Accounts().Project;
        var boundaries = BoundarySamples.Add(project, BoundaryType.Exclusion, "none", "M1", "M2");
        AssignBoundary(project, boundaries[1], "M1");
        AssignBoundary(project, boundaries[2], "M2");
        var variant = AddVariant(project, "V", "M1");

        // Act & Assert
        Assert.Equal(["none", "M1"], project.ContentOf(variant.Id).Boundaries.Select(e => e.Text.Value));
    }

    [Fact]
    public void Modules_that_are_left_out_come_in_their_order()
    {
        // Arrange
        var project = TreeWithModules().Project;
        project.MoveModule(Module(project, "M3").Id, afterModuleId: null);
        var variant = AddVariant(project, "V", "M1");

        // Act & Assert
        Assert.Equal(["M3", "M2"], project.ContentOf(variant.Id).LeftOutModules.Select(e => e.Name.Value));
    }

    [Fact]
    public void A_variant_the_project_does_not_have_is_refused()
    {
        // Arrange: one of another project
        var project = Accounts().Project;
        var foreign = AddVariant(Accounts().Project, "V");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.ContentOf(foreign.Id));

        // Assert
        Assert.Equal(VariantPlan.ExportVariantNotFoundErrorCode, exception.Code?.Key);
    }

    private static WorkItemTree Accounts()
    {
        var tree = new WorkItemTree("Accounts", " Tables", " Login", " Picture", "  Upload", "   Crop", "Alone");
        AddModules(tree.Project, "M1", "M2");
        Assign(tree, "Login", "M1");
        Assign(tree, "Picture", "M2");
        Assign(tree, "Alone", "M2");
        return tree;
    }

    private static List<string> WorkItems(WorkItemTree tree, VariantContent content)
        => [.. tree.Breakdown.Items.Where(e => content.HasWorkItem(e.Id)).Select(e => e.Name.Value).Order(StringComparer.Ordinal)];

    private static void AddRisk(WorkItemTree tree, string text, string? itemName = null, string? moduleName = null)
    {
        // The module first, because a risk that follows one cannot get its own
        RiskSamples.Add(tree.Project, text);
        AssignRisk(tree.Project, text, moduleName);
        if (itemName is not null)
        {
            RiskSamples.Link(tree, text, itemName);
        }
    }
}

using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Risks;

/// <summary>
/// The entries a risk can be linked to, and what happens to a link when its entry is removed.
/// </summary>
public class LinkRiskTests
{
    [Theory]
    [InlineData("A")]
    [InlineData("A1")]
    [InlineData("A1a")]
    [InlineData("C")]
    public void A_risk_can_be_linked_to_a_leaf_and_to_a_branch_of_any_area(string itemName)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();

        // Act
        var risk = RiskSamples.Link(tree, "R1", itemName);

        // Assert
        Assert.Equal(tree[itemName].Id, risk.WorkItemId);
    }

    [Theory]
    [InlineData("C1")]
    [InlineData("A1")]
    [InlineData("E1")]
    public void A_risk_can_be_linked_to_a_boundary_of_any_type(string boundaryText)
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;

        // Act
        var risk = RiskSamples.LinkBoundary(project, "R1", boundaryText);

        // Assert
        Assert.Equal(BoundarySamples.Find(project, boundaryText).Id, risk.BoundaryId);
    }

    [Fact]
    public void Two_risks_can_be_linked_to_the_same_entries()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();

        // Act
        var (first, second) = (RiskSamples.Complete(tree, "R1"), RiskSamples.Complete(tree, "R2"));

        // Assert
        Assert.Equal((tree["A1"].Id, BoundarySamples.Find(tree.Project, "E1").Id), (first.WorkItemId, first.BoundaryId));
        Assert.Equal((first.WorkItemId, first.BoundaryId), (second.WorkItemId, second.BoundaryId));
    }

    [Fact]
    public void An_unknown_work_item_is_refused_and_the_link_stays()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Link(tree, "R1", "B");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => tree.Project.LinkRiskToWorkItem(risk.Id, Guid.CreateVersion7(), risk.ConcurrencyToken));

        // Assert
        Assert.Equal(RiskList.WorkItemNotFoundErrorCode, exception.Code?.Key);
        Assert.Equal(["The work item does not exist in this project."], exception.DetailsDictionary[nameof(ProjectRisk.WorkItemId)]);
        Assert.Equal(tree["B"].Id, risk.WorkItemId);
    }

    [Fact]
    public void An_unknown_boundary_is_refused_and_the_link_stays()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var risk = RiskSamples.LinkBoundary(project, "R1", "A1");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.LinkRiskToBoundary(risk.Id, Guid.CreateVersion7(), risk.ConcurrencyToken));

        // Assert
        Assert.Equal(RiskList.BoundaryNotFoundErrorCode, exception.Code?.Key);
        Assert.Equal(["The boundary does not exist in this project."], exception.DetailsDictionary[nameof(ProjectRisk.BoundaryId)]);
        Assert.Equal(BoundarySamples.Find(project, "A1").Id, risk.BoundaryId);
    }

    [Fact]
    public void Removing_a_work_item_clears_the_links_to_its_whole_branch_and_nothing_else()
    {
        // Arrange: R1 is linked to the parent, R2 to the deepest item and R3 to another item
        var tree = RiskSamples.TreeWithRisks();
        var (parent, deepest, other) = (RiskSamples.Complete(tree, "R1", "A1"), RiskSamples.Link(tree, "R2", "A1a"), RiskSamples.Link(tree, "R3", "B"));
        var versions = VersionsOf(tree.Project);

        // Act
        tree.Project.RemoveWorkItem(tree["A"].Id);

        // Assert
        Assert.Null(parent.WorkItemId);
        Assert.Null(deepest.WorkItemId);
        Assert.Equal(tree["B"].Id, other.WorkItemId);
        Assert.NotNull(parent.BoundaryId);
        Assert.Equal(versions, VersionsOf(tree.Project));
        RiskSamples.AssertRisks(tree.Project, "R1 R2 R3");
    }

    [Fact]
    public void Removing_an_area_clears_the_links_to_its_items_and_nothing_else()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var (top, deepest, other) = (RiskSamples.Complete(tree, "R1", "A"), RiskSamples.Link(tree, "R2", "A1a"), RiskSamples.Link(tree, "R3", "C"));
        var area = tree.Project.Areas.First();
        var versions = VersionsOf(tree.Project);

        // Act
        tree.Project.RemoveArea(area.Id, area.ConcurrencyToken, expectedWorkItemCount: 4);

        // Assert
        Assert.Null(top.WorkItemId);
        Assert.Null(deepest.WorkItemId);
        Assert.Equal(tree["C"].Id, other.WorkItemId);
        Assert.NotNull(top.BoundaryId);
        Assert.Equal(versions, VersionsOf(tree.Project));
        RiskSamples.AssertRisks(tree.Project, "R1 R2 R3");
    }

    [Fact]
    public void A_refused_removal_of_an_area_keeps_the_links()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Link(tree, "R1", "A");
        var area = tree.Project.Areas.First();

        // Act
        Action act = () => tree.Project.RemoveArea(area.Id, area.ConcurrencyToken, expectedWorkItemCount: 3);

        // Assert
        Assert.Throws<BusinessConflictException>(act);
        Assert.Equal(tree["A"].Id, risk.WorkItemId);
    }

    [Fact]
    public void Removing_a_boundary_clears_the_links_to_it_and_nothing_else()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var (first, second, other) = (RiskSamples.Complete(tree, "R1", "B", "A1"), RiskSamples.LinkBoundary(tree.Project, "R2", "A1"), RiskSamples.LinkBoundary(tree.Project, "R3", "E1"));
        var versions = VersionsOf(tree.Project);

        // Act
        tree.Project.RemoveBoundary(BoundarySamples.Find(tree.Project, "A1").Id);

        // Assert
        Assert.Null(first.BoundaryId);
        Assert.Null(second.BoundaryId);
        Assert.Equal(BoundarySamples.Find(tree.Project, "E1").Id, other.BoundaryId);
        Assert.Equal(tree["B"].Id, first.WorkItemId);
        Assert.Equal(versions, VersionsOf(tree.Project));
        RiskSamples.AssertRisks(tree.Project, "R1 R2 R3");
    }

    [Fact]
    public void A_duplicate_of_a_linked_entry_has_no_link()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Complete(tree, "R1", "A1", "E1");
        var links = (risk.WorkItemId, risk.BoundaryId);

        // Act
        tree.Project.DuplicateWorkItem(tree["A"].Id);
        tree.Project.DuplicateBoundary(BoundarySamples.Find(tree.Project, "E1").Id);

        // Assert
        Assert.Equal(links, (risk.WorkItemId, risk.BoundaryId));
        Assert.All(RiskSamples.ListOf(tree.Project).Risks.Where(e => e != risk), e => Assert.Equal((null, null), (e.WorkItemId, e.BoundaryId)));
    }

    private static List<Guid> VersionsOf(Project project) => [.. RiskSamples.ListOf(project).Risks.Select(e => e.ConcurrencyToken)];
}

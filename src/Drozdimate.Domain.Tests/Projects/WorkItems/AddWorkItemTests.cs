using Drozdimate.Domain.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class AddWorkItemTests
{
    [Fact]
    public void Items_are_added_after_their_last_sibling_with_a_new_structure_version()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "B");
        var version = tree.Breakdown.ConcurrencyToken;

        // Act
        var top = tree.Project.AddWorkItem(tree.Design, null, WorkItemTree.Name("C"));
        var child = tree.Project.AddWorkItem(tree.Design, tree["A"].Id, WorkItemTree.Name("A2"));

        // Assert
        tree.AssertDesign("A", " A1", " A2", "B", "C");
        Assert.Equal((null, 3), (top.ParentWorkItemId, top.Position));
        Assert.Equal((tree["A"].Id, 2), (child.ParentWorkItemId, child.Position));
        Assert.Equal(7, child.Id.Version);
        Assert.Equal(string.Empty, child.Description.Value);
        Assert.NotEqual(version, tree.Breakdown.ConcurrencyToken);
    }

    [Fact]
    public void Areas_have_separate_orders()
    {
        // Arrange
        var tree = new WorkItemTree("A", "B");

        // Act
        tree.AddAll(tree.Build, "C");

        // Assert
        tree.AssertTree(tree.Build, "C");
    }

    [Fact]
    public void Siblings_may_share_a_name()
    {
        // Arrange & Act
        var tree = new WorkItemTree("Same", "Same");

        // Assert
        tree.AssertDesign("Same", "Same");
    }

    [Fact]
    public void An_unknown_area_or_parent_is_not_found()
    {
        // Arrange
        var tree = new WorkItemTree("A");

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.AddWorkItem(Guid.CreateVersion7(), null, WorkItemTree.Name("B")));
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.AddWorkItem(tree.Design, Guid.CreateVersion7(), WorkItemTree.Name("B")));
        tree.AssertDesign("A");
    }

    [Fact]
    public void A_parent_in_another_area_is_not_found()
    {
        // Arrange
        var tree = new WorkItemTree("A");

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.AddWorkItem(tree.Build, tree["A"].Id, WorkItemTree.Name("B")));
        tree.AssertTree(tree.Build);
    }

    [Fact]
    public void The_deepest_level_is_allowed_and_one_more_is_refused()
    {
        // Arrange
        var tree = new WorkItemTree();
        tree.AddChain(tree.Design, WorkBreakdown.MaxLevels);
        var deepest = tree[$"L{WorkBreakdown.MaxLevels}"];

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => tree.Project.AddWorkItem(tree.Design, deepest.Id, WorkItemTree.Name("Too deep")));

        // Assert
        Assert.Equal(WorkBreakdown.TooDeepErrorCode, exception.Code?.Key);
        Assert.Equal(WorkBreakdown.MaxLevels, tree.Breakdown.Items.Count);
    }

    [Fact]
    public void The_last_item_up_to_the_limit_is_added_and_one_more_is_refused()
    {
        // Arrange
        var tree = new WorkItemTree();
        tree.FillUpTo(WorkBreakdown.MaxItems - 1);

        // Act
        tree.Project.AddWorkItem(tree.Design, null, WorkItemTree.Name("Last"));
        var version = tree.Breakdown.ConcurrencyToken;
        var exception = Assert.Throws<BusinessRuleValidationException>(() => tree.Project.AddWorkItem(tree.Design, null, WorkItemTree.Name("One too many")));

        // Assert
        Assert.Equal(WorkBreakdown.LimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal("A project can have at most 1,000 work items.", exception.Message);
        Assert.Equal(WorkBreakdown.MaxItems, tree.Breakdown.Items.Count);
        Assert.Equal(version, tree.Breakdown.ConcurrencyToken);
    }

    [Fact]
    public void The_first_child_leaves_the_estimate_of_its_parent_and_the_version_of_it()
    {
        // Arrange
        var tree = new WorkItemTree("A");
        tree.SetEstimate("A", WorkItemTree.Estimate(1, 2, 6));
        var version = tree["A"].EstimateConcurrencyToken;

        // Act
        var child = tree.Project.AddWorkItem(tree.Design, tree["A"].Id, WorkItemTree.Name("A1"));

        // Assert
        Assert.Null(child.Estimate);
        Assert.Equal(WorkItemTree.Estimate(1, 2, 6), tree["A"].Estimate);
        Assert.Equal(version, tree["A"].EstimateConcurrencyToken);
    }
}

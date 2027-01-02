using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Domain.Tests.Projects.Variants;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class DuplicateWorkItemTests
{
    [Fact]
    public void The_subtree_is_copied_as_the_next_sibling()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "  A1a", " A2", "B");
        tree.Project.DescribeWorkItem(tree["A1a"].Id, WorkItemTree.Text("Details."), tree["A1a"].ConcurrencyToken);
        var originalIds = tree.Breakdown.Items.Select(e => e.Id).ToHashSet();
        var version = tree.Breakdown.ConcurrencyToken;

        // Act
        var copies = tree.Project.DuplicateWorkItem(tree["A"].Id);

        // Assert
        tree.AssertDesign("A", " A1", "  A1a", " A2", "A", " A1", "  A1a", " A2", "B");
        Assert.Equal(["A", "A1", "A1a", "A2"], copies.Select(e => e.Name.Value));
        Assert.Equal("Details.", copies[2].Description.Value);
        Assert.Equal(2, copies[0].Position);
        Assert.DoesNotContain(copies, e => originalIds.Contains(e.Id));
        Assert.NotEqual(version, tree.Breakdown.ConcurrencyToken);
    }

    [Fact]
    public void The_copies_have_the_same_own_modules_with_new_versions()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A1", "M1");
        VariantSamples.Assign(tree, "A2", "M2");
        var versions = tree.Breakdown.Items.Select(e => e.ModuleConcurrencyToken).ToHashSet();

        // Act
        var copies = tree.Project.DuplicateWorkItem(tree["A"].Id);

        // Assert
        tree.AssertDesign("A", " A1", "  A1a", "  A1b", " A2", "A", " A1", "  A1a", "  A1b", " A2", "B");
        Assert.Equal(
            [null, VariantSamples.IdOf(tree.Project, "M1"), null, null, VariantSamples.IdOf(tree.Project, "M2")],
            copies.Select(e => e.ModuleId));
        Assert.DoesNotContain(copies, e => versions.Contains(e.ModuleConcurrencyToken));
    }

    [Fact]
    public void A_copy_of_an_item_that_follows_another_one_follows_it_too()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A", "M1");

        // Act
        var copy = tree.Project.DuplicateWorkItem(tree["A2"].Id)[0];

        // Assert
        Assert.Null(copy.ModuleId);
        Assert.Equal(VariantSamples.IdOf(tree.Project, "M1"), tree.Breakdown.ModuleOf(copy.Id));
    }

    [Fact]
    public void A_change_of_the_copy_leaves_the_original_alone()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1");
        var original = tree["A"];
        var copy = tree.Project.DuplicateWorkItem(original.Id)[0];

        // Act
        tree.Project.RenameWorkItem(copy.Id, WorkItemTree.Name("Copy"), copy.ConcurrencyToken);
        tree.Project.RemoveWorkItem(copy.Id);

        // Assert
        tree.AssertDesign("A", " A1");
        Assert.Same(original, tree["A"]);
    }

    [Fact]
    public void A_copy_may_fill_the_project_and_not_exceed_the_limit()
    {
        // Arrange: a subtree of 2 with room for exactly 2
        var tree = new WorkItemTree("A", " A1");
        tree.FillUpTo(WorkBreakdown.MaxItems - 2);
        var id = tree["A"].Id;

        // Act
        tree.Project.DuplicateWorkItem(id);
        var exception = Assert.Throws<BusinessRuleValidationException>(() => tree.Project.DuplicateWorkItem(id));

        // Assert
        Assert.Equal(WorkBreakdown.LimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal(WorkBreakdown.MaxItems, tree.Breakdown.Items.Count);
    }

    [Fact]
    public void Nothing_is_copied_when_only_a_part_would_fit()
    {
        // Arrange: a subtree of 2 with room for 1
        var tree = new WorkItemTree("A", " A1");
        tree.FillUpTo(WorkBreakdown.MaxItems - 1);

        // Act
        Assert.Throws<BusinessRuleValidationException>(() => tree.Project.DuplicateWorkItem(tree["A"].Id));

        // Assert
        Assert.Equal(WorkBreakdown.MaxItems - 1, tree.Breakdown.Items.Count);
        tree.AssertDesign("A", " A1");
    }

    [Fact]
    public void An_unknown_item_is_not_found()
    {
        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => new WorkItemTree("A").Project.DuplicateWorkItem(Guid.CreateVersion7()));
    }

    [Fact]
    public void The_copies_have_equal_estimates_with_versions_of_their_own()
    {
        // Arrange
        var tree = WorkItemTree.WithEstimates();
        var versions = tree.Breakdown.Items.Select(e => e.EstimateConcurrencyToken).ToHashSet();

        // Act
        var copies = tree.Project.DuplicateWorkItem(tree["A"].Id);

        // Assert: the kept estimate of the branch, the one of a leaf, and none
        Assert.Equal([WorkItemTree.Estimate(10, 20, 30), WorkItemTree.Estimate(1, 2, 6), null], copies.Select(e => e.Estimate));
        Assert.DoesNotContain(copies, e => versions.Contains(e.EstimateConcurrencyToken));
    }

    [Fact]
    public void An_estimate_of_the_copy_leaves_the_original_alone()
    {
        // Arrange
        var tree = WorkItemTree.WithEstimates();
        var original = tree["A1"];
        var copy = tree.Project.DuplicateWorkItem(original.Id)[0];

        // Act
        tree.Project.EstimateWorkItem(copy.Id, WorkItemTree.Estimate(2, 4, 8), copy.EstimateConcurrencyToken);

        // Assert
        Assert.Equal(WorkItemTree.Estimate(1, 2, 6), original.Estimate);
    }
}

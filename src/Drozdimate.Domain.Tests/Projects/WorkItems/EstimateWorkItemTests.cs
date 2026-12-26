using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class EstimateWorkItemTests
{
    [Fact]
    public void A_new_item_is_not_estimated()
    {
        // Act
        var item = new WorkItemTree("A")["A"];

        // Assert
        Assert.Null(item.Estimate);
        Assert.NotEqual(Guid.Empty, item.EstimateConcurrencyToken);
    }

    [Fact]
    public void The_estimate_is_stored_with_a_new_estimate_version_and_the_other_versions_unchanged()
    {
        // Arrange
        var tree = new WorkItemTree("A", "B");
        var (item, other) = (tree["A"], tree["B"]);
        var (estimateVersion, itemVersion, structureVersion) = (item.EstimateConcurrencyToken, item.ConcurrencyToken, tree.Breakdown.ConcurrencyToken);
        var estimate = WorkItemTree.Estimate(1, 6, 2);

        // Act
        var changed = tree.Project.EstimateWorkItem(item.Id, estimate, estimateVersion);

        // Assert
        Assert.Same(item, changed);
        Assert.Equal(estimate, item.Estimate);
        Assert.NotEqual(estimateVersion, item.EstimateConcurrencyToken);
        Assert.Equal(itemVersion, item.ConcurrencyToken);
        Assert.Equal(structureVersion, tree.Breakdown.ConcurrencyToken);
        Assert.Null(other.Estimate);
    }

    [Fact]
    public void An_estimate_is_replaced_and_removed_as_a_whole()
    {
        // Arrange
        var tree = new WorkItemTree("A");
        var item = tree["A"];
        tree.Project.EstimateWorkItem(item.Id, WorkItemTree.Estimate(1, 6, 2), item.EstimateConcurrencyToken);

        // Act & Assert
        tree.Project.EstimateWorkItem(item.Id, WorkItemTree.Estimate(0, 0, 0), item.EstimateConcurrencyToken);
        Assert.Equal(WorkItemTree.Estimate(0, 0, 0), item.Estimate);

        var version = item.EstimateConcurrencyToken;
        tree.Project.EstimateWorkItem(item.Id, null, version);
        Assert.Null(item.Estimate);
        Assert.NotEqual(version, item.EstimateConcurrencyToken);
    }

    [Fact]
    public void A_rename_a_description_and_a_move_keep_the_estimate_and_its_version()
    {
        // Arrange
        var tree = new WorkItemTree("A", "B");
        var item = tree["A"];
        tree.Project.EstimateWorkItem(item.Id, WorkItemTree.Estimate(1, 6, 2), item.EstimateConcurrencyToken);
        var version = item.EstimateConcurrencyToken;

        // Act
        tree.Project.RenameWorkItem(item.Id, WorkItemTree.Name("Changed"), item.ConcurrencyToken);
        tree.Project.DescribeWorkItem(item.Id, WorkItemTree.Text("Text"), item.ConcurrencyToken);
        tree.Project.MoveWorkItem(item.Id, tree.Build, null, null);

        // Assert
        Assert.Equal(WorkItemTree.Estimate(1, 6, 2), item.Estimate);
        Assert.Equal(version, item.EstimateConcurrencyToken);
    }

    [Fact]
    public void An_outdated_version_is_refused_and_nothing_changes()
    {
        // Arrange
        var tree = new WorkItemTree("A");
        var item = tree["A"];
        var outdated = item.EstimateConcurrencyToken;
        tree.Project.EstimateWorkItem(item.Id, WorkItemTree.Estimate(1, 6, 2), outdated);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => tree.Project.EstimateWorkItem(item.Id, null, outdated));

        // Assert
        Assert.Equal(WorkBreakdown.EstimateChangedErrorCode, exception.Code?.Key);
        Assert.Equal(WorkItemTree.Estimate(1, 6, 2), item.Estimate);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void A_branch_keeps_its_estimate_and_refuses_to_change_or_remove_it(bool remove)
    {
        // Arrange
        var tree = new WorkItemTree("A");
        var item = tree["A"];
        tree.Project.EstimateWorkItem(item.Id, WorkItemTree.Estimate(4, 14, 6), item.EstimateConcurrencyToken);
        tree.Project.AddWorkItem(tree.Design, item.Id, WorkItemTree.Name("A1"));
        ThreePointEstimate? estimate = remove ? null : WorkItemTree.Estimate(1, 6, 2);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => tree.Project.EstimateWorkItem(item.Id, estimate, item.EstimateConcurrencyToken));

        // Assert
        Assert.Equal(WorkBreakdown.ItemIsBranchErrorCode, exception.Code?.Key);
        Assert.Equal(WorkItemTree.Estimate(4, 14, 6), item.Estimate);
    }

    [Fact]
    public void A_branch_is_refused_as_a_branch_even_with_an_outdated_version()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => tree.Project.EstimateWorkItem(tree["A"].Id, WorkItemTree.Estimate(1, 6, 2), Guid.CreateVersion7()));

        // Assert
        Assert.Equal(WorkBreakdown.ItemIsBranchErrorCode, exception.Code?.Key);
    }

    [Fact]
    public void An_item_that_is_a_leaf_again_can_be_estimated_again()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1");
        var item = tree["A"];
        tree.Project.RemoveWorkItem(tree["A1"].Id);

        // Act
        tree.Project.EstimateWorkItem(item.Id, WorkItemTree.Estimate(1, 6, 2), item.EstimateConcurrencyToken);

        // Assert
        Assert.Equal(WorkItemTree.Estimate(1, 6, 2), item.Estimate);
    }

    [Fact]
    public void An_unknown_item_is_not_found()
    {
        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => new WorkItemTree("A").Project.EstimateWorkItem(Guid.CreateVersion7(), null, Guid.CreateVersion7()));
    }
}

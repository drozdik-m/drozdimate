using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

/// <summary>
/// What the breakdown derives from the tree: branches, levels and counts.
/// </summary>
public class WorkBreakdownTests
{
    [Fact]
    public void Branches_levels_and_counts_follow_from_the_tree()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "  A1a", " A2", "B");
        tree.AddAll(tree.Build, "C", " C1");

        // Act & Assert
        Assert.Equal(["A", "A1", "C"], tree.Breakdown.Items.Where(e => tree.Breakdown.IsBranch(e.Id)).Select(e => e.Name.Value).Order());
        Assert.Equal(1, tree.Breakdown.LevelOf(tree["A"].Id));
        Assert.Equal(2, tree.Breakdown.LevelOf(tree["A2"].Id));
        Assert.Equal(3, tree.Breakdown.LevelOf(tree["A1a"].Id));
        Assert.Equal(5, tree.Breakdown.CountInArea(tree.Design));
        Assert.Equal(2, tree.Breakdown.CountInArea(tree.Build));
    }

    [Fact]
    public void A_branch_becomes_a_leaf_when_its_last_child_goes()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1");

        // Act
        tree.Project.RemoveWorkItem(tree["A1"].Id);

        // Assert
        Assert.False(tree.Breakdown.IsBranch(tree["A"].Id));
    }

    [Fact]
    public void Leaves_in_order_follow_the_areas_and_the_trees()
    {
        // Arrange: the items are added in another order than they are read
        var tree = new WorkItemTree("A", " A1", "B");
        tree.AddAll(tree.Build, "C", " C1", " C2");
        tree.Project.AddWorkItem(tree.Design, tree["A1"].Id, WorkItemTree.Name("A1a"));
        tree.Project.AddWorkItem(tree.Design, tree["A"].Id, WorkItemTree.Name("A2"));

        // Act & Assert
        Assert.Equal(["A1a", "A2", "B", "C1", "C2"], NamesOf(tree.Design, tree.Build));
        Assert.Equal(["C1", "C2", "A1a", "A2", "B"], NamesOf(tree.Build, tree.Design));
        Assert.Empty(NamesOf());

        IEnumerable<string> NamesOf(params Guid[] areaIds) => tree.Breakdown.LeavesInOrder(areaIds).Select(e => e.Name.Value);
    }

    [Fact]
    public void An_empty_breakdown_counts_nothing_and_knows_no_item()
    {
        // Arrange
        var tree = new WorkItemTree();
        var unknown = Guid.CreateVersion7();

        // Act & Assert
        Assert.Equal(0, tree.Breakdown.CountInArea(tree.Design));
        Assert.False(tree.Breakdown.IsBranch(unknown));
        Assert.Throws<BusinessNotFoundException>(() => tree.Breakdown.LevelOf(unknown));
    }
}

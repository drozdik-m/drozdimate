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

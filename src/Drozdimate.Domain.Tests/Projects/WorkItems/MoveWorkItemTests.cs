using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Domain.Tests.Projects.Variants;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class MoveWorkItemTests
{
    /// <summary>
    /// Gets moves inside the tree A (A1 (A1a), A2), B, C: item, new parent, neighbor to follow, and the expected tree.
    /// </summary>
    public static TheoryData<string, string?, string?, string[]> Moves => new()
    {
        // Among siblings, to the first, a middle and the last place
        { "C", null, null, ["C", "A", " A1", "  A1a", " A2", "B"] },
        { "C", null, "A", ["A", " A1", "  A1a", " A2", "C", "B"] },
        { "A", null, "B", ["B", "A", " A1", "  A1a", " A2", "C"] },
        { "A", null, "C", ["B", "C", "A", " A1", "  A1a", " A2"] },

        // Under another item, with and without children
        { "A", "B", null, ["B", " A", "  A1", "   A1a", "  A2", "C"] },
        { "C", "A", "A1", ["A", " A1", "  A1a", " C", " A2", "B"] },

        // Out to a higher level
        { "A1", null, "A", ["A", " A2", "A1", " A1a", "B", "C"] },
        { "A1a", "A", "A2", ["A", " A1", " A2", " A1a", "B", "C"] },
    };

    [Theory]
    [MemberData(nameof(Moves))]
    public void The_subtree_moves_and_the_order_stays_without_gaps(string item, string? parent, string? after, string[] expected)
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "  A1a", " A2", "B", "C");
        var (itemVersion, structureVersion) = (tree[item].ConcurrencyToken, tree.Breakdown.ConcurrencyToken);

        // Act
        var moved = tree.Project.MoveWorkItem(tree[item].Id, tree.Design, IdOf(tree, parent), IdOf(tree, after));

        // Assert
        tree.AssertDesign(expected);
        Assert.Same(tree[item], moved.Item);
        Assert.Empty(moved.ModuleChanges);
        Assert.Equal(itemVersion, moved.Item.ConcurrencyToken);
        Assert.NotEqual(structureVersion, tree.Breakdown.ConcurrencyToken);
    }

    [Fact]
    public void A_move_to_another_area_takes_the_whole_subtree()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "  A1a", "B");
        tree.AddAll(tree.Build, "C", "D");

        // Act
        tree.Project.MoveWorkItem(tree["A"].Id, tree.Build, null, tree["C"].Id);

        // Assert
        tree.AssertDesign("B");
        tree.AssertTree(tree.Build, "C", "A", " A1", "  A1a", "D");
    }

    [Fact]
    public void A_move_into_an_empty_area_is_its_first_item()
    {
        // Arrange
        var tree = new WorkItemTree("A");

        // Act
        tree.Project.MoveWorkItem(tree["A"].Id, tree.Build, null, null);

        // Assert
        tree.AssertDesign();
        tree.AssertTree(tree.Build, "A");
    }

    [Fact]
    public void Own_modules_stay_when_the_new_place_has_none()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A1a", "M1");
        var version = tree["A1a"].ModuleConcurrencyToken;

        // Act
        var moved = tree.Project.MoveWorkItem(tree["A1"].Id, tree.Design, tree["B"].Id, null);

        // Assert
        tree.AssertDesign("A", " A2", "B", " A1", "  A1a", "  A1b");
        Assert.Empty(moved.ModuleChanges);
        Assert.Equal(("A1a=M1", version), (VariantSamples.OwnModules(tree), tree["A1a"].ModuleConcurrencyToken));
    }

    [Theory]
    [InlineData("A", "A1a=M1 A2=M2")]
    [InlineData("A1", "A1a=M1")]
    public void Own_modules_are_removed_when_the_items_follow_the_new_parent(string item, string removed)
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A1a", "M1");
        VariantSamples.Assign(tree, "A2", "M2");
        VariantSamples.Assign(tree, "B", "M3");
        var names = tree.Breakdown.Items.ToDictionary(e => e.Id, e => e.Name.Value);
        var modules = VariantSamples.PlanOf(tree.Project).Modules.ToDictionary(e => e.Id, e => e.Name.Value);

        // Act
        var moved = tree.Project.MoveWorkItem(tree[item].Id, tree.Design, tree["B"].Id, null);

        // Assert
        Assert.Equal(removed, string.Join(' ', moved.ModuleChanges.Select(e => $"{names[e.WorkItemId]}={modules[e.PreviousModuleId.GetValueOrDefault()]}")));
        Assert.All(moved.ModuleChanges, e => Assert.Null(e.ModuleId));
        Assert.All(moved.ModuleChanges, e => Assert.Equal(tree[names[e.WorkItemId]].ModuleConcurrencyToken, e.Version));
        Assert.Equal(VariantSamples.IdOf(tree.Project, "M3"), tree.Breakdown.ModuleOf(tree["A1a"].Id));
    }

    [Theory]
    [InlineData("A", null, null)]
    [InlineData("B", null, "A")]
    [InlineData("A1", "A", null)]
    [InlineData("A2", "A", "A1")]
    public void A_move_to_the_same_place_changes_nothing(string item, string? parent, string? after)
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", " A2", "B");
        var version = tree.Breakdown.ConcurrencyToken;

        // Act
        tree.Project.MoveWorkItem(tree[item].Id, tree.Design, IdOf(tree, parent), IdOf(tree, after));

        // Assert
        tree.AssertDesign("A", " A1", " A2", "B");
        Assert.Equal(version, tree.Breakdown.ConcurrencyToken);
    }

    [Theory]
    [InlineData("A", null)]
    [InlineData("A1", null)]
    [InlineData("A1a", null)]
    [InlineData(null, "A")]
    public void A_move_into_the_own_subtree_or_after_itself_is_refused(string? parent, string? after)
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "  A1a", "B");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(
            () => tree.Project.MoveWorkItem(tree["A"].Id, tree.Design, IdOf(tree, parent), IdOf(tree, after)));

        // Assert
        Assert.Equal(WorkBreakdown.MoveIntoItselfErrorCode, exception.Code?.Key);
        tree.AssertDesign("A", " A1", "  A1a", "B");
    }

    [Fact]
    public void A_subtree_may_reach_the_deepest_level_and_not_go_below_it()
    {
        // Arrange: a chain of 7 and a subtree of 2 levels
        var tree = new WorkItemTree();
        tree.AddChain(tree.Design, WorkBreakdown.MaxLevels - 1);
        tree.AddAll(tree.Build, "A", " A1");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(
            () => tree.Project.MoveWorkItem(tree["A"].Id, tree.Design, tree["L7"].Id, null));
        tree.Project.MoveWorkItem(tree["A"].Id, tree.Design, tree["L6"].Id, null);

        // Assert
        Assert.Equal(WorkBreakdown.TooDeepErrorCode, exception.Code?.Key);
        Assert.Equal(WorkBreakdown.MaxLevels, tree.Breakdown.LevelOf(tree["A1"].Id));
        tree.AssertTree(tree.Build);
    }

    [Fact]
    public void A_missing_or_moved_target_is_a_conflict()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "B");
        tree.AddAll(tree.Build, "C");
        var unknown = Guid.CreateVersion7();

        // Act: an unknown parent, a parent in another area, an unknown neighbor, and a neighbor under another parent
        (Guid? Parent, Guid? After)[] targets = [(unknown, null), (tree["C"].Id, null), (null, unknown), (null, tree["A1"].Id)];
        var exceptions = targets
            .Select(e => Assert.Throws<BusinessConflictException>(() => tree.Project.MoveWorkItem(tree["B"].Id, tree.Design, e.Parent, e.After)))
            .ToList();

        // Assert
        Assert.All(exceptions, e => Assert.Equal(WorkBreakdown.MoveTargetChangedErrorCode, e.Code?.Key));
        tree.AssertDesign("A", " A1", "B");
    }

    [Fact]
    public void An_unknown_item_or_area_is_not_found()
    {
        // Arrange
        var tree = new WorkItemTree("A");

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.MoveWorkItem(Guid.CreateVersion7(), tree.Design, null, null));
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.MoveWorkItem(tree["A"].Id, Guid.CreateVersion7(), null, null));
    }

    [Fact]
    public void A_move_to_another_area_keeps_every_estimate_and_its_version()
    {
        // Arrange
        var tree = WorkItemTree.WithEstimates();
        var before = tree.Breakdown.Items.Select(e => (e.Id, e.Estimate, e.EstimateConcurrencyToken)).ToList();

        // Act
        tree.Project.MoveWorkItem(tree["A"].Id, tree.Build, null, null);

        // Assert
        tree.AssertTree(tree.Build, "A", " A1", " A2");
        Assert.Equal(before, tree.Breakdown.Items.Select(e => (e.Id, e.Estimate, e.EstimateConcurrencyToken)));
    }

    [Fact]
    public void Without_its_last_child_the_parent_has_its_own_estimate_again()
    {
        // Arrange
        var tree = WorkItemTree.WithEstimates();

        // Act
        tree.Project.MoveWorkItem(tree["A1"].Id, tree.Design, null, null);
        tree.Project.MoveWorkItem(tree["A2"].Id, tree.Design, null, null);

        // Assert
        Assert.False(tree.Breakdown.IsBranch(tree["A"].Id));
        Assert.Equal(WorkItemTree.Estimate(10, 20, 30), tree["A"].Estimate);
    }

    private static Guid? IdOf(WorkItemTree tree, string? name) => name is not null ? tree[name].Id : null;
}

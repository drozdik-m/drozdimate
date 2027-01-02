using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class RestoreWorkItemModulesTests
{
    [Fact]
    public void An_undo_right_after_the_assignment_restores_every_module()
    {
        // Arrange
        var (tree, changes) = BranchAssigned();
        var version = tree.Breakdown.ConcurrencyToken;

        // Act
        var restored = Undo(tree, "A", changes);

        // Assert
        Assert.Equal("A1b=M1 A2=M2 B=M2", VariantSamples.OwnModules(tree));
        Assert.Equal([tree["A"].Id, tree["A1b"].Id, tree["A2"].Id], restored.Select(e => e.WorkItemId));
        Assert.All(restored, e => Assert.Equal(tree.Breakdown.Items.Single(item => item.Id == e.WorkItemId).ModuleConcurrencyToken, e.Version));
        Assert.NotEqual(version, tree.Breakdown.ConcurrencyToken);
    }

    [Fact]
    public void A_former_module_of_the_branch_returns()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A", "M1");
        var changes = VariantSamples.Assign(tree, "A", "M2");

        // Act
        Undo(tree, "A", changes);

        // Assert
        Assert.Equal("A=M1", VariantSamples.OwnModules(tree));
    }

    [Theory]
    [InlineData("deleted")]
    [InlineData("moved away")]
    [InlineData("module deleted")]
    public void An_item_below_that_changed_is_skipped(string change)
    {
        // Arrange
        var (tree, changes) = BranchAssigned();
        var itemId = tree["A1b"].Id;
        switch (change)
        {
            case "deleted":
                tree.Project.RemoveWorkItem(itemId);
                break;
            case "moved away":
                tree.Project.MoveWorkItem(itemId, tree.Build, null, null);
                break;
            default:
                tree.Project.RemoveModule(VariantSamples.Module(tree.Project, "M1").Id, new ModuleEntryCounts(0, 0, 0));
                break;
        }

        // Act
        var restored = Undo(tree, "A", changes);

        // Assert
        Assert.Equal("A2=M2 B=M2", VariantSamples.OwnModules(tree));
        Assert.DoesNotContain(restored, e => e.WorkItemId == itemId);
    }

    [Fact]
    public void An_item_below_with_another_version_is_skipped()
    {
        // Arrange
        var (tree, changes) = BranchAssigned();
        var below = Below(changes).Select(e => e.WorkItemId == tree["A2"].Id ? e with { ExpectedVersion = Guid.CreateVersion7() } : e);

        // Act
        tree.Project.RestoreWorkItemModules(tree["A"].Id, null, changes[0].Version, [.. below]);

        // Assert
        Assert.Equal("A1b=M1 B=M2", VariantSamples.OwnModules(tree));
    }

    [Fact]
    public void Items_on_one_way_never_both_get_a_module()
    {
        // Arrange: the same request could name an item and one below it
        var tree = VariantSamples.TreeWithModules();
        var moduleId = VariantSamples.Module(tree.Project, "M1").Id;
        ModuleToRestore[] below = [.. new[] { "A1a", "A1", "A1b" }.Select(e => new ModuleToRestore(tree[e].Id, moduleId, tree[e].ModuleConcurrencyToken))];

        // Act
        tree.Project.RestoreWorkItemModules(tree["A"].Id, null, tree["A"].ModuleConcurrencyToken, below);

        // Assert
        Assert.Equal("A1a=M1 A1b=M1", VariantSamples.OwnModules(tree));
    }

    [Fact]
    public void Items_below_stay_as_they_are_when_the_branch_gets_its_module_back()
    {
        // Arrange: the branch itself had a module, so none below can have had one
        var tree = VariantSamples.TreeWithModules();
        var (first, second) = (VariantSamples.Module(tree.Project, "M1").Id, VariantSamples.Module(tree.Project, "M2").Id);

        // Act
        tree.Project.RestoreWorkItemModules(
            tree["A"].Id, first, tree["A"].ModuleConcurrencyToken, [new ModuleToRestore(tree["A2"].Id, second, tree["A2"].ModuleConcurrencyToken)]);

        // Assert
        Assert.Equal("A=M1", VariantSamples.OwnModules(tree));
    }

    [Fact]
    public void A_branch_whose_former_module_is_gone_gets_none()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A", "M1");
        var changes = VariantSamples.Assign(tree, "A", "M2");
        tree.Project.RemoveModule(VariantSamples.Module(tree.Project, "M1").Id, new ModuleEntryCounts(0, 0, 0));

        // Act
        Undo(tree, "A", changes);

        // Assert
        Assert.Equal(string.Empty, VariantSamples.OwnModules(tree));
    }

    [Fact]
    public void A_branch_that_was_assigned_again_is_refused()
    {
        // Arrange
        var (tree, changes) = BranchAssigned();
        VariantSamples.Assign(tree, "A", "M1");

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => Undo(tree, "A", changes));
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.RestoreWorkItemModules(Guid.CreateVersion7(), null, Guid.CreateVersion7(), []));

        // Assert
        Assert.Equal(VariantPlan.EntryModuleChangedErrorCode, exception.Code?.Key);
        Assert.Equal("A=M1 B=M2", VariantSamples.OwnModules(tree));
    }

    [Fact]
    public void An_undo_after_a_move_restores_every_module_at_the_former_place()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A1a", "M1");
        VariantSamples.Assign(tree, "A1b", "M2");
        VariantSamples.Assign(tree, "B", "M3");
        var moved = tree.Project.MoveWorkItem(tree["A1"].Id, tree.Design, tree["B"].Id, null);
        Assert.Equal("B=M3", VariantSamples.OwnModules(tree));

        // Act: first the place, then the modules; the branch itself never had one
        tree.Project.MoveWorkItem(tree["A1"].Id, tree.Design, tree["A"].Id, null);
        tree.Project.RestoreWorkItemModules(tree["A1"].Id, null, tree["A1"].ModuleConcurrencyToken, Below(moved.ModuleChanges));

        // Assert
        tree.AssertDesign("A", " A1", "  A1a", "  A1b", " A2", "B");
        Assert.Equal("A1a=M1 A1b=M2 B=M3", VariantSamples.OwnModules(tree));
    }

    [Fact]
    public void An_undo_after_a_move_is_refused_when_an_item_above_has_a_module_by_then()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A1", "M1");
        VariantSamples.Assign(tree, "B", "M3");
        var moved = tree.Project.MoveWorkItem(tree["A1"].Id, tree.Design, tree["B"].Id, null);
        tree.Project.MoveWorkItem(tree["A1"].Id, tree.Design, tree["A"].Id, null);
        VariantSamples.Assign(tree, "A", "M2");

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => Undo(tree, "A1", moved.ModuleChanges));

        // Assert
        Assert.Equal(WorkBreakdown.FollowsModuleErrorCode, exception.Code?.Key);
        Assert.Equal("A=M2 B=M3", VariantSamples.OwnModules(tree));
    }

    /// <summary>
    /// The tree after "A" got M3, which removed M1 from "A1b" and M2 from "A2". "B" has M2.
    /// </summary>
    private static (WorkItemTree Tree, IReadOnlyList<ModuleChange> Changes) BranchAssigned()
    {
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A1b", "M1");
        VariantSamples.Assign(tree, "A2", "M2");
        VariantSamples.Assign(tree, "B", "M2");
        return (tree, VariantSamples.Assign(tree, "A", "M3"));
    }

    private static IReadOnlyList<ModuleChange> Undo(WorkItemTree tree, string item, IReadOnlyList<ModuleChange> changes)
        => tree.Project.RestoreWorkItemModules(tree[item].Id, changes[0].PreviousModuleId, changes[0].Version, Below(changes.Skip(1)));

    private static IReadOnlyList<ModuleToRestore> Below(IEnumerable<ModuleChange> changes)
        => [.. changes.Where(e => e.PreviousModuleId is not null).Select(e => new ModuleToRestore(e.WorkItemId, e.PreviousModuleId.GetValueOrDefault(), e.Version))];
}

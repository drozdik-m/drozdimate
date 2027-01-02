using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class AssignWorkItemTests
{
    [Fact]
    public void A_module_is_set_replaced_and_removed()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        var item = tree["A1a"];
        var contentVersions = (item.ConcurrencyToken, item.EstimateConcurrencyToken);

        foreach (var (moduleName, expected) in new[] { ("M1", "A1a=M1"), ("M2", "A1a=M2"), (null, string.Empty) })
        {
            var (version, previousId, structureVersion) = (item.ModuleConcurrencyToken, item.ModuleId, tree.Breakdown.ConcurrencyToken);

            // Act
            var changes = VariantSamples.Assign(tree, "A1a", moduleName);

            // Assert
            Assert.Equal(expected, VariantSamples.OwnModules(tree));
            Assert.NotEqual(version, item.ModuleConcurrencyToken);
            Assert.NotEqual(structureVersion, tree.Breakdown.ConcurrencyToken);
            Assert.Equal([new ModuleChange(item.Id, VariantSamples.IdOf(tree.Project, moduleName), previousId, item.ModuleConcurrencyToken)], changes);
        }

        // Assert: an edit of the name or the estimate by someone else is not refused
        Assert.Equal(contentVersions, (item.ConcurrencyToken, item.EstimateConcurrencyToken));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("M1")]
    public void The_same_module_changes_nothing(string? moduleName)
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A1", moduleName);
        VariantSamples.Assign(tree, "B", "M2");
        var versions = (tree["A1"].ModuleConcurrencyToken, tree.Breakdown.ConcurrencyToken);

        // Act
        var changes = VariantSamples.Assign(tree, "A1", moduleName);

        // Assert
        Assert.Empty(changes);
        Assert.Equal(versions, (tree["A1"].ModuleConcurrencyToken, tree.Breakdown.ConcurrencyToken));
    }

    [Fact]
    public void Everything_below_follows_and_loses_its_own_module()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A1b", "M1");
        VariantSamples.Assign(tree, "A2", "M2");
        VariantSamples.Assign(tree, "B", "M2");
        var untouched = (tree["A1a"].ModuleConcurrencyToken, tree["B"].ModuleConcurrencyToken);

        // Act
        var changes = VariantSamples.Assign(tree, "A", "M3");

        // Assert: the item first, then those below in their order
        Assert.Equal("A=M3 B=M2", VariantSamples.OwnModules(tree));
        Assert.Equal(
            [Change("A", null, "M3"), Change("A1b", "M1", null), Change("A2", "M2", null)],
            changes);
        Assert.Equal(untouched, (tree["A1a"].ModuleConcurrencyToken, tree["B"].ModuleConcurrencyToken));
        Assert.All(["A", "A1", "A1a", "A1b", "A2"], e => Assert.Equal(VariantSamples.IdOf(tree.Project, "M3"), tree.Breakdown.ModuleOf(tree[e].Id)));
        AssertModulesOfItemsMatch();

        ModuleChange Change(string item, string? before, string? now)
            => new(tree[item].Id, VariantSamples.IdOf(tree.Project, now), VariantSamples.IdOf(tree.Project, before), tree[item].ModuleConcurrencyToken);

        void AssertModulesOfItemsMatch()
            => Assert.Equal(tree.Breakdown.Items.ToDictionary(e => e.Id, e => tree.Breakdown.ModuleOf(e.Id)), tree.Breakdown.ModulesOfItems());
    }

    [Fact]
    public void Removing_the_module_of_a_branch_leaves_the_items_below_without_one()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A2", "M2");
        VariantSamples.Assign(tree, "A", "M1");

        // Act
        VariantSamples.Assign(tree, "A", null);

        // Assert: what A2 had before returns only with an undo
        Assert.Equal(string.Empty, VariantSamples.OwnModules(tree));
    }

    [Theory]
    [InlineData("A1", "M2")]
    [InlineData("A1a", "M1")]
    [InlineData("A1a", null)]
    public void An_item_that_follows_another_one_is_refused(string item, string? moduleName)
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A", "M1");
        var version = tree.Breakdown.ConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => VariantSamples.Assign(tree, item, moduleName));

        // Assert
        Assert.Equal(WorkBreakdown.FollowsModuleErrorCode, exception.Code?.Key);
        Assert.Equal(("A=M1", version), (VariantSamples.OwnModules(tree), tree.Breakdown.ConcurrencyToken));
    }

    [Fact]
    public void An_old_version_an_unknown_module_and_an_unknown_item_are_refused()
    {
        // Arrange
        var tree = VariantSamples.TreeWithModules();
        var (item, moduleId) = (tree["A1"], VariantSamples.IdOf(tree.Project, "M1"));
        var oldVersion = item.ModuleConcurrencyToken;
        VariantSamples.Assign(tree, "A1", "M2");

        // Act
        var old = Assert.Throws<BusinessConflictException>(() => tree.Project.AssignWorkItem(item.Id, moduleId, oldVersion));
        var unknown = Assert.Throws<BusinessRuleValidationException>(() => tree.Project.AssignWorkItem(item.Id, Guid.CreateVersion7(), item.ModuleConcurrencyToken));
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.AssignWorkItem(Guid.CreateVersion7(), moduleId, item.ModuleConcurrencyToken));

        // Assert
        Assert.Equal((VariantPlan.EntryModuleChangedErrorCode, VariantPlan.ModuleNotFoundErrorCode), (old.Code?.Key, unknown.Code?.Key));
        Assert.Equal("A1=M2", VariantSamples.OwnModules(tree));
    }
}

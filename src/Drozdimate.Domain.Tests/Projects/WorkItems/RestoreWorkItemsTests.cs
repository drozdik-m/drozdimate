using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.Variants;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class RestoreWorkItemsTests
{
    /// <summary>
    /// Gets copies that are not one subtree with each parent before its children.
    /// </summary>
    public static TheoryData<string> InvalidCopies => ["empty", "duplicate id", "child before parent", "second root", "too deep", "two own modules on one way"];

    [Theory]
    [InlineData("A")]
    [InlineData("B")]
    [InlineData("B1")]
    [InlineData("B2")]
    [InlineData("C")]
    public void An_undo_right_after_the_delete_gives_the_identical_tree(string name)
    {
        // Arrange
        string[] items = ["A", "B", " B1", "  B1a", " B2", "C"];
        var tree = new WorkItemTree(items);
        tree.Project.DescribeWorkItem(tree[name].Id, WorkItemTree.Text("Details."), tree[name].ConcurrencyToken);
        var deleted = tree.Project.RemoveWorkItem(tree[name].Id);
        var version = tree.Breakdown.ConcurrencyToken;

        // Act
        var restored = tree.Project.RestoreWorkItems(deleted);

        // Assert
        tree.AssertDesign(items);
        Assert.Equal("Details.", tree[name].Description.Value);
        Assert.False(restored.AtTopLevel);
        Assert.Equal(tree[name], restored.Items[0]);
        Assert.Equal(deleted.Items.Select(e => e.Id), restored.NewIds.Keys);
        Assert.Equal(restored.Items.Select(e => e.Id), deleted.Items.Select(e => restored.NewIds[e.Id]));
        Assert.DoesNotContain(restored.NewIds, e => e.Key == e.Value);
        Assert.NotEqual(version, tree.Breakdown.ConcurrencyToken);
    }

    [Fact]
    public void The_items_follow_the_nearest_earlier_sibling_that_is_still_there()
    {
        // Arrange
        var tree = new WorkItemTree("A", "B", "C", "D");
        var deleted = tree.Project.RemoveWorkItem(tree["C"].Id);
        tree.Project.RemoveWorkItem(tree["B"].Id);

        // Act
        tree.Project.RestoreWorkItems(deleted);

        // Assert
        tree.AssertDesign("A", "C", "D");
    }

    [Fact]
    public void Without_any_earlier_sibling_left_the_items_come_first()
    {
        // Arrange: A moved under D, so it is no longer a sibling
        var tree = new WorkItemTree("A", "B", "C", "D");
        var deleted = tree.Project.RemoveWorkItem(tree["B"].Id);
        tree.Project.MoveWorkItem(tree["A"].Id, tree.Design, tree["D"].Id, null);

        // Act
        tree.Project.RestoreWorkItems(deleted);

        // Assert
        tree.AssertDesign("B", "C", "D", " A");
    }

    [Fact]
    public void With_the_parent_gone_the_items_go_to_the_end_of_the_top_level()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "  A1a", "B");
        var deleted = tree.Project.RemoveWorkItem(tree["A1"].Id);
        tree.Project.RemoveWorkItem(tree["A"].Id);

        // Act
        var restored = tree.Project.RestoreWorkItems(deleted);

        // Assert
        tree.AssertDesign("B", "A1", " A1a");
        Assert.True(restored.AtTopLevel);
    }

    [Fact]
    public void With_the_parent_in_another_area_the_items_return_to_their_own_area()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "B");
        var deleted = tree.Project.RemoveWorkItem(tree["A1"].Id);
        tree.Project.MoveWorkItem(tree["A"].Id, tree.Build, null, null);

        // Act
        var restored = tree.Project.RestoreWorkItems(deleted);

        // Assert
        tree.AssertDesign("B", "A1");
        tree.AssertTree(tree.Build, "A");
        Assert.True(restored.AtTopLevel);
    }

    [Fact]
    public void With_the_parent_too_deep_the_items_go_to_the_end_of_the_top_level()
    {
        // Arrange: the parent moves from level 1 to level 7, where a subtree of 2 levels no longer fits
        var tree = new WorkItemTree("A", " A1", "  A1a");
        tree.AddChain(tree.Design, WorkBreakdown.MaxLevels - 2);
        var deleted = tree.Project.RemoveWorkItem(tree["A1"].Id);
        tree.Project.MoveWorkItem(tree["A"].Id, tree.Design, tree["L6"].Id, null);

        // Act
        var restored = tree.Project.RestoreWorkItems(deleted);

        // Assert
        Assert.True(restored.AtTopLevel);
        Assert.Equal(1, tree.Breakdown.LevelOf(tree["A1"].Id));
        Assert.Equal(2, tree["A1"].Position);
    }

    [Fact]
    public void With_the_area_gone_the_restore_is_not_found()
    {
        // Arrange
        var tree = new WorkItemTree("A");
        var deleted = tree.Project.RemoveWorkItem(tree["A"].Id);
        var area = tree.Project.Areas.First();
        tree.Project.RemoveArea(area.Id, area.ConcurrencyToken, expectedWorkItemCount: 0);

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.RestoreWorkItems(deleted));
    }

    [Fact]
    public void Over_the_limit_nothing_is_restored()
    {
        // Arrange: a subtree of 2 with room for 1
        var tree = new WorkItemTree("A", " A1");
        var deleted = tree.Project.RemoveWorkItem(tree["A"].Id);
        tree.FillUpTo(WorkBreakdown.MaxItems - 1);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => tree.Project.RestoreWorkItems(deleted));

        // Assert
        Assert.Equal(WorkBreakdown.LimitReachedErrorCode, exception.Code?.Key);
        tree.AssertDesign();
    }

    [Theory]
    [MemberData(nameof(InvalidCopies))]
    public void An_invalid_copy_is_refused(string kind)
    {
        // Arrange
        var tree = new WorkItemTree("A");
        var ids = Enumerable.Range(0, WorkBreakdown.MaxLevels + 1).Select(_ => Guid.CreateVersion7()).ToArray();
        DeletedWorkItem[] items = kind switch
        {
            "empty" => [],
            "duplicate id" => [Copy(ids[0], null), Copy(ids[1], ids[0]), Copy(ids[1], ids[0])],
            "child before parent" => [Copy(ids[0], null), Copy(ids[2], ids[1]), Copy(ids[1], ids[0])],
            "second root" => [Copy(ids[0], null), Copy(ids[1], null)],
            "two own modules on one way" => [Copy(ids[0], null, ids[3]), Copy(ids[1], ids[0]), Copy(ids[2], ids[1], ids[4])],
            _ => [.. ids.Select((id, i) => Copy(id, i > 0 ? ids[i - 1] : null))],
        };

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(
            () => tree.Project.RestoreWorkItems(new DeletedWorkItems(tree.Design, null, [], items, [])));

        // Assert
        Assert.Equal(WorkBreakdown.RestoreInvalidErrorCode, exception.Code?.Key);
        tree.AssertDesign("A");
    }

    [Fact]
    public void An_undo_brings_every_estimate_back_with_new_versions()
    {
        // Arrange
        var tree = WorkItemTree.WithEstimates();
        var versions = tree.Breakdown.Items.Select(e => e.EstimateConcurrencyToken).ToHashSet();
        var deleted = tree.Project.RemoveWorkItem(tree["A"].Id);

        // Act
        var restored = tree.Project.RestoreWorkItems(deleted);

        // Assert
        Assert.Equal([WorkItemTree.Estimate(10, 20, 30), WorkItemTree.Estimate(1, 2, 6), null], restored.Items.Select(e => e.Estimate));
        Assert.DoesNotContain(restored.Items, e => versions.Contains(e.EstimateConcurrencyToken));
    }

    [Fact]
    public void An_undo_brings_every_own_module_back_with_new_versions()
    {
        // Arrange
        var tree = TreeWithOwnModules();
        var versions = tree.Breakdown.Items.Select(e => e.ModuleConcurrencyToken).ToHashSet();
        var deleted = tree.Project.RemoveWorkItem(tree["A"].Id);

        // Act
        var restored = tree.Project.RestoreWorkItems(deleted);

        // Assert
        Assert.False(restored.ModuleRemoved);
        Assert.Equal("A1=M1 A2=M2", VariantSamples.OwnModules(tree));
        Assert.DoesNotContain(restored.Items, e => versions.Contains(e.ModuleConcurrencyToken));
    }

    [Fact]
    public void A_module_that_is_gone_or_of_another_project_is_left_out_and_reported()
    {
        // Arrange
        var tree = TreeWithOwnModules();
        var deleted = tree.Project.RemoveWorkItem(tree["A"].Id);
        tree.Project.RemoveModule(VariantSamples.Module(tree.Project, "M1").Id, new ModuleEntryCounts(0, 0, 0));

        // Act
        var restored = tree.Project.RestoreWorkItems(deleted);

        // Assert
        Assert.True(restored.ModuleRemoved);
        Assert.Equal("A2=M2", VariantSamples.OwnModules(tree));
    }

    [Fact]
    public void With_a_module_at_the_parent_the_items_follow_it_without_a_report()
    {
        // Arrange
        var tree = TreeWithOwnModules();
        var deleted = tree.Project.RemoveWorkItem(tree["A1"].Id);
        VariantSamples.Assign(tree, "A", "M3");

        // Act
        var restored = tree.Project.RestoreWorkItems(deleted);

        // Assert
        Assert.False(restored.ModuleRemoved);
        Assert.Equal("A=M3", VariantSamples.OwnModules(tree));
    }

    [Fact]
    public void The_links_of_risks_return_with_the_new_ids_and_keep_the_versions()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var (top, deepest, other) = (RiskSamples.Link(tree, "R1", "A"), RiskSamples.Link(tree, "R2", "A1a"), RiskSamples.Link(tree, "R3", "B"));
        var versions = new[] { top, deepest, other }.Select(e => e.ConcurrencyToken).ToList();
        var deleted = tree.Project.RemoveWorkItem(tree["A"].Id);

        // Act
        tree.Project.RestoreWorkItems(deleted);

        // Assert
        Assert.Equal((tree["A"].Id, tree["A1a"].Id, tree["B"].Id), (top.WorkItemId, deepest.WorkItemId, other.WorkItemId));
        Assert.Equal(versions, new[] { top, deepest, other }.Select(e => e.ConcurrencyToken));
    }

    [Fact]
    public void A_risk_that_is_gone_or_has_another_link_by_then_is_left_alone()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var (gone, relinked, waiting) = (RiskSamples.Link(tree, "R1", "A"), RiskSamples.Link(tree, "R2", "A"), RiskSamples.Link(tree, "R3", "A"));
        var deleted = tree.Project.RemoveWorkItem(tree["A"].Id);
        tree.Project.RemoveRisk(gone.Id);
        RiskSamples.Link(tree, "R2", "B");

        // Act
        tree.Project.RestoreWorkItems(deleted);

        // Assert
        Assert.Equal((tree["B"].Id, tree["A"].Id), (relinked.WorkItemId, waiting.WorkItemId));
        RiskSamples.AssertRisks(tree.Project, "R2 R3");
    }

    [Fact]
    public void Links_with_unknown_risks_or_items_outside_the_copy_are_ignored()
    {
        // Arrange: an item that exists but was not deleted must not be linked either
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Find(tree.Project, "R1");
        var deleted = tree.Project.RemoveWorkItem(tree["A"].Id) with
        {
            RiskLinks = [new(Guid.CreateVersion7(), tree["B"].Id), new(risk.Id, tree["B"].Id), new(risk.Id, Guid.CreateVersion7())],
        };

        // Act
        tree.Project.RestoreWorkItems(deleted);

        // Assert
        Assert.All(RiskSamples.ListOf(tree.Project).Risks, e => Assert.Null(e.WorkItemId));
    }

    private static WorkItemTree TreeWithOwnModules()
    {
        var tree = VariantSamples.TreeWithModules();
        VariantSamples.Assign(tree, "A1", "M1");
        VariantSamples.Assign(tree, "A2", "M2");
        return tree;
    }

    private static DeletedWorkItem Copy(Guid id, Guid? parentId, Guid? moduleId = null)
        => new(id, parentId, WorkItemTree.Name("Copy"), WorkItemDescription.Empty, Estimate: null, moduleId);
}

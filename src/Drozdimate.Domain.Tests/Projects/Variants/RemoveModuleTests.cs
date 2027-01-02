using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class RemoveModuleTests
{
    /// <summary>
    /// Gets what the person agreed to for 3 work items, 2 risks and 1 boundary, and whether the module may be deleted.
    /// </summary>
    public static TheoryData<int, int, int, bool> Agreements => new()
    {
        { 3, 2, 1, true },
        { 4, 3, 2, true },
        { 2, 2, 1, false },
        { 3, 1, 1, false },
        { 3, 2, 0, false },

        // More of one kind does not make up for less of another
        { 9, 1, 9, false },
    };

    [Fact]
    public void The_counts_contain_leaves_risks_and_boundaries_that_have_or_follow_the_module()
    {
        // Arrange
        var tree = ProjectWithEntries();

        // Act
        var counts = tree.Project.CountEntries(VariantSamples.Module(tree.Project, "M1").Id);

        // Assert: A1a, A1b and A2, not the branches; R1 has it, R2 follows A2; E1 has it
        Assert.Equal(new ModuleEntryCounts(3, 2, 1), counts);
    }

    [Fact]
    public void A_risk_counts_for_the_module_it_follows_and_not_for_its_inactive_own_one()
    {
        // Arrange: R1 has M1 itself and follows B with M2
        var tree = ProjectWithEntries();
        VariantSamples.Assign(tree, "B", "M2");

        // Act
        RiskSamples.Link(tree, "R1", "B");

        // Assert
        Assert.Equal(1, tree.Project.CountEntries(VariantSamples.Module(tree.Project, "M1").Id).Risks);
        Assert.Equal(1, tree.Project.CountEntries(VariantSamples.Module(tree.Project, "M2").Id).Risks);
    }

    [Fact]
    public void The_entries_stay_without_a_module_and_the_gap_closes()
    {
        // Arrange
        var tree = ProjectWithEntries();
        var project = tree.Project;
        var (module, risk, boundary) = (VariantSamples.Module(project, "M1"), RiskSamples.Find(project, "R1"), BoundarySamples.Find(project, "E1"));
        var modules = (tree["A"].ModuleConcurrencyToken, risk.ModuleConcurrencyToken, boundary.ModuleConcurrencyToken);
        var contents = (tree["A"].ConcurrencyToken, tree["A"].EstimateConcurrencyToken, risk.ConcurrencyToken, boundary.ConcurrencyToken);
        var (breakdownVersion, planVersion) = (tree.Breakdown.ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken);

        // Act
        project.RemoveModule(module.Id, project.CountEntries(module.Id));

        // Assert
        VariantSamples.AssertModules(project, "M2 M3");
        tree.AssertDesign("A", " A1", "  A1a", "  A1b", " A2", "B");
        Assert.Equal((string.Empty, null, null), (VariantSamples.OwnModules(tree), risk.ModuleId, boundary.ModuleId));
        Assert.Equal([VariantSamples.Module(project, "M2").Id], VariantSamples.Variant(project, "V1").ModuleIds);
        Assert.Empty(VariantSamples.Variant(project, "V2").ModuleIds);

        // Assert: an assignment based on the former module is refused, an edit of the content is not
        Assert.NotEqual(modules.Item1, tree["A"].ModuleConcurrencyToken);
        Assert.NotEqual(modules.Item2, risk.ModuleConcurrencyToken);
        Assert.NotEqual(modules.Item3, boundary.ModuleConcurrencyToken);
        Assert.Equal(contents, (tree["A"].ConcurrencyToken, tree["A"].EstimateConcurrencyToken, risk.ConcurrencyToken, boundary.ConcurrencyToken));
        Assert.NotEqual(breakdownVersion, tree.Breakdown.ConcurrencyToken);
        Assert.NotEqual(planVersion, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Fact]
    public void An_inactive_own_module_of_a_risk_is_removed_too()
    {
        // Arrange
        var tree = ProjectWithEntries();
        VariantSamples.Assign(tree, "B", "M2");
        RiskSamples.Link(tree, "R1", "B");
        var id = VariantSamples.Module(tree.Project, "M1").Id;

        // Act
        tree.Project.RemoveModule(id, tree.Project.CountEntries(id));

        // Assert: otherwise it would point to a module that is gone
        Assert.Null(RiskSamples.Find(tree.Project, "R1").ModuleId);
    }

    [Theory]
    [MemberData(nameof(Agreements))]
    public void It_is_deleted_unless_the_number_of_entries_of_a_kind_has_grown(int workItems, int risks, int boundaries, bool isDeleted)
    {
        // Arrange
        var tree = ProjectWithEntries();
        var id = VariantSamples.Module(tree.Project, "M1").Id;
        var version = VariantSamples.PlanOf(tree.Project).ConcurrencyToken;

        // Act
        var exception = Record.Exception(() => tree.Project.RemoveModule(id, new ModuleEntryCounts(workItems, risks, boundaries)));

        // Assert
        Assert.Equal(isDeleted, !VariantSamples.PlanOf(tree.Project).HasModule(id));
        if (!isDeleted)
        {
            Assert.Equal(VariantPlan.ModuleEntriesChangedErrorCode, Assert.IsType<BusinessConflictException>(exception).Code?.Key);
            Assert.Equal(("A=M1", version), (VariantSamples.OwnModules(tree), VariantSamples.PlanOf(tree.Project).ConcurrencyToken));
        }
    }

    [Fact]
    public void Without_entries_the_versions_of_the_other_lists_stay()
    {
        // Arrange
        var tree = ProjectWithEntries();
        var project = tree.Project;
        var versions = Versions();

        // Act
        project.RemoveModule(VariantSamples.Module(project, "M3").Id, new ModuleEntryCounts(0, 0, 0));

        // Assert
        Assert.Equal(versions, Versions());

        object Versions() => (tree.Breakdown.ConcurrencyToken, RiskSamples.ListOf(project).ConcurrencyToken, BoundarySamples.ListOf(project).ConcurrencyToken);
    }

    [Fact]
    public void An_unknown_module_is_not_found()
    {
        // Arrange
        var project = ProjectWithEntries().Project;

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.CountEntries(Guid.CreateVersion7()));
        Assert.Throws<BusinessNotFoundException>(() => project.RemoveModule(Guid.CreateVersion7(), new ModuleEntryCounts(0, 0, 0)));
    }

    /// <summary>
    /// The tree with M1 at "A", at the risk R1 and the boundary E1, the risk R2 linked to "A2", and two variants with M1.
    /// </summary>
    private static WorkItemTree ProjectWithEntries()
    {
        var tree = VariantSamples.TreeWithModules();
        RiskSamples.Add(tree.Project, "R1", "R2", "R3");
        BoundarySamples.Add(tree.Project, BoundaryType.Exclusion, "E1", "E2");
        VariantSamples.Assign(tree, "A", "M1");
        VariantSamples.AssignRisk(tree.Project, "R1", "M1");
        RiskSamples.Link(tree, "R2", "A2");
        VariantSamples.AssignBoundary(tree.Project, BoundarySamples.Find(tree.Project, "E1"), "M1");
        VariantSamples.AddVariant(tree.Project, "V1", "M1", "M2");
        VariantSamples.AddVariant(tree.Project, "V2", "M1");
        return tree;
    }
}

using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Variants;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Risks;

public class RestoreRiskTests
{
    [Theory]
    [InlineData("R1")]
    [InlineData("R2")]
    [InlineData("R3")]
    public void The_risk_returns_to_its_place_with_every_value_and_a_new_id(string text)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Complete(tree, text);
        var deleted = tree.Project.RemoveRisk(risk.Id);
        var listVersion = RiskSamples.ListOf(tree.Project).ConcurrencyToken;

        // Act
        var restored = tree.Project.RestoreRisk(deleted);

        // Assert
        Assert.Equal((false, false, false), (restored.WorkItemRemoved, restored.BoundaryRemoved, restored.ModuleRemoved));
        Assert.NotEqual(risk.Id, restored.Risk.Id);
        Assert.NotEqual(risk.ModuleConcurrencyToken, restored.Risk.ModuleConcurrencyToken);
        Assert.Equal(RiskSamples.ContentOf(risk), RiskSamples.ContentOf(restored.Risk));
        Assert.NotEqual(listVersion, RiskSamples.ListOf(tree.Project).ConcurrencyToken);
        RiskSamples.AssertRisks(tree.Project, "R1 R2 R3");
    }

    [Fact]
    public void A_risk_with_only_a_text_returns_with_only_a_text()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var risk = RiskSamples.Find(project, "R2");

        // Act
        var restored = project.RestoreRisk(project.RemoveRisk(risk.Id));

        // Assert
        Assert.Equal((false, false), (restored.WorkItemRemoved, restored.BoundaryRemoved));
        Assert.Equal(RiskSamples.ContentOf(risk), RiskSamples.ContentOf(restored.Risk));
    }

    [Fact]
    public void It_follows_the_nearest_former_neighbor_that_still_exists()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var deleted = project.RemoveRisk(RiskSamples.Add(project, "R4")[0].Id);
        RiskSamples.Add(project, "R5");
        project.RemoveRisk(RiskSamples.Find(project, "R3").Id);

        // Act
        project.RestoreRisk(deleted);

        // Assert
        RiskSamples.AssertRisks(project, "R1 R2 R4 R5");
    }

    [Fact]
    public void Without_a_former_neighbor_it_takes_the_first_place()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var deleted = project.RemoveRisk(RiskSamples.Find(project, "R2").Id);
        project.RemoveRisk(RiskSamples.Find(project, "R1").Id);

        // Act
        project.RestoreRisk(deleted);

        // Assert
        RiskSamples.AssertRisks(project, "R2 R3");
    }

    [Fact]
    public void Neighbors_deleted_one_after_another_return_in_any_order()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var first = project.RemoveRisk(RiskSamples.Find(project, "R1").Id);
        var second = project.RemoveRisk(RiskSamples.Find(project, "R2").Id);

        // Act
        project.RestoreRisk(second);
        project.RestoreRisk(first);

        // Assert
        RiskSamples.AssertRisks(project, "R1 R2 R3");
    }

    [Theory]
    [InlineData(true, false)]
    [InlineData(false, true)]
    [InlineData(true, true)]
    public void A_link_to_an_entry_that_is_gone_is_left_out_and_reported(bool withoutWorkItem, bool withoutBoundary)
    {
        // Arrange: "A" is deleted with the linked "A1a" below it
        var tree = RiskSamples.TreeWithRisks();
        var project = tree.Project;
        var risk = RiskSamples.Complete(tree, "R2", itemName: "A1a");
        var (itemId, boundaryId) = (risk.WorkItemId, risk.BoundaryId);
        var deleted = project.RemoveRisk(risk.Id);
        if (withoutWorkItem)
        {
            project.RemoveWorkItem(tree["A"].Id);
        }

        if (withoutBoundary)
        {
            project.RemoveBoundary(BoundarySamples.Find(project, "E1").Id);
        }

        // Act
        var restored = project.RestoreRisk(deleted);

        // Assert
        Assert.Equal((withoutWorkItem, withoutBoundary), (restored.WorkItemRemoved, restored.BoundaryRemoved));
        Assert.Equal(withoutWorkItem ? null : itemId, restored.Risk.WorkItemId);
        Assert.Equal(withoutBoundary ? null : boundaryId, restored.Risk.BoundaryId);
        Assert.Equal((risk.Text, risk.Rating), (restored.Risk.Text, restored.Risk.Rating));
        RiskSamples.AssertRisks(project, "R1 R2 R3");
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void A_module_that_is_gone_or_of_another_project_is_left_out_and_reported(bool isFromAnotherProject)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Complete(tree, "R2");
        var moduleId = risk.ModuleId.GetValueOrDefault();
        var deleted = tree.Project.RemoveRisk(risk.Id);
        if (isFromAnotherProject)
        {
            deleted = deleted with { ModuleId = VariantSamples.PlanOf(VariantSamples.TreeWithModules().Project).Modules.First().Id };
        }
        else
        {
            tree.Project.RemoveModule(moduleId, new ModuleEntryCounts(0, 0, 0));
        }

        // Act
        var restored = tree.Project.RestoreRisk(deleted);

        // Assert
        Assert.Equal((false, false, true), (restored.WorkItemRemoved, restored.BoundaryRemoved, restored.ModuleRemoved));
        Assert.Null(restored.Risk.ModuleId);
    }

    [Fact]
    public void An_own_module_returns_also_while_the_risk_follows_its_work_item()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Complete(tree, "R2");
        VariantSamples.AddModules(tree.Project, "M1");
        VariantSamples.Assign(tree, "A", "M1");

        // Act
        var restored = tree.Project.RestoreRisk(tree.Project.RemoveRisk(risk.Id));

        // Assert: it applies again when the link is removed
        Assert.Equal((risk.ModuleId, false), (restored.Risk.ModuleId, restored.ModuleRemoved));
    }

    [Fact]
    public void At_the_limit_it_is_refused()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var deleted = project.RemoveRisk(RiskSamples.Find(project, "R1").Id);
        RiskSamples.FillUpTo(project, total: RiskList.MaxRisks);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.RestoreRisk(deleted));

        // Assert
        Assert.Equal(RiskList.LimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal("R2", RiskSamples.ListOf(project).Risks.First().Text.Value);
    }

    [Fact]
    public void The_copy_holds_every_property_of_a_risk()
    {
        // Arrange: the id and the versions are new after a restore, and the position follows from the neighbors
        string[] notCopied = [nameof(ProjectRisk.Id), nameof(ProjectRisk.ConcurrencyToken), nameof(ProjectRisk.ModuleConcurrencyToken), nameof(ProjectRisk.Position)];

        // Act
        var copied = typeof(DeletedRisk).GetProperties().Select(e => e.Name).Except([nameof(DeletedRisk.PreviousRiskIds)]);

        // Assert: a property missing here would be lost by an undo
        Assert.Equal(typeof(ProjectRisk).GetProperties().Select(e => e.Name).Except(notCopied).Order(), copied.Order());
    }
}

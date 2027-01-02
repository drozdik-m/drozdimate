using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class AssignRiskTests
{
    [Fact]
    public void A_module_is_set_replaced_and_removed()
    {
        // Arrange
        var project = TreeWithRisk().Project;
        var risk = RiskSamples.Find(project, "R1");
        var otherVersions = (risk.ConcurrencyToken, RiskSamples.ListOf(project).ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken);

        foreach (var moduleName in new[] { "M1", "M2", null })
        {
            var version = risk.ModuleConcurrencyToken;

            // Act
            VariantSamples.AssignRisk(project, "R1", moduleName);

            // Assert
            Assert.Equal(VariantSamples.IdOf(project, moduleName), risk.ModuleId);
            Assert.NotEqual(version, risk.ModuleConcurrencyToken);
        }

        // Assert: no rule spans several risks, so the list keeps its version
        Assert.Equal(otherVersions, (risk.ConcurrencyToken, RiskSamples.ListOf(project).ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken));
    }

    [Fact]
    public void The_same_module_keeps_the_version()
    {
        // Arrange
        var project = TreeWithRisk().Project;
        var version = VariantSamples.AssignRisk(project, "R1", "M1").ModuleConcurrencyToken;

        // Act & Assert
        Assert.Equal(version, VariantSamples.AssignRisk(project, "R1", "M1").ModuleConcurrencyToken);
    }

    [Theory]
    [InlineData("A")]
    [InlineData("A1a")]
    public void A_risk_that_follows_its_work_item_is_refused(string item)
    {
        // Arrange: the linked item has the module, or follows one
        var tree = TreeWithRisk();
        VariantSamples.Assign(tree, "A", "M1");
        RiskSamples.Link(tree, "R1", item);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => VariantSamples.AssignRisk(tree.Project, "R1", "M2"));

        // Assert
        Assert.Equal(RiskList.FollowsWorkItemErrorCode, exception.Code?.Key);
        Assert.Null(RiskSamples.Find(tree.Project, "R1").ModuleId);
    }

    [Fact]
    public void An_own_module_stays_while_the_risk_follows_its_work_item()
    {
        // Arrange
        var tree = TreeWithRisk();
        var risk = VariantSamples.AssignRisk(tree.Project, "R1", "M2");

        // Act: linked to an item with a module, and the link removed again
        VariantSamples.Assign(tree, "A", "M1");
        RiskSamples.Link(tree, "R1", "A1");
        tree.Project.LinkRiskToWorkItem(risk.Id, null, risk.ConcurrencyToken);

        // Assert
        Assert.Equal(VariantSamples.IdOf(tree.Project, "M2"), risk.ModuleId);
    }

    [Fact]
    public void An_old_version_an_unknown_module_and_an_unknown_risk_are_refused()
    {
        // Arrange
        var project = TreeWithRisk().Project;
        var risk = RiskSamples.Find(project, "R1");

        // Act
        var old = Assert.Throws<BusinessConflictException>(() => project.AssignRisk(risk.Id, VariantSamples.IdOf(project, "M1"), Guid.CreateVersion7()));
        var unknown = Assert.Throws<BusinessRuleValidationException>(() => project.AssignRisk(risk.Id, Guid.CreateVersion7(), risk.ModuleConcurrencyToken));
        Assert.Throws<BusinessNotFoundException>(() => project.AssignRisk(Guid.CreateVersion7(), null, risk.ModuleConcurrencyToken));

        // Assert
        Assert.Equal((VariantPlan.EntryModuleChangedErrorCode, VariantPlan.ModuleNotFoundErrorCode), (old.Code?.Key, unknown.Code?.Key));
        Assert.Null(risk.ModuleId);
    }

    private static WorkItemTree TreeWithRisk()
    {
        var tree = VariantSamples.TreeWithModules();
        RiskSamples.Add(tree.Project, "R1");
        return tree;
    }
}

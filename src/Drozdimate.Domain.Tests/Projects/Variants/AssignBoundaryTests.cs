using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class AssignBoundaryTests
{
    [Theory]
    [InlineData("C1")]
    [InlineData("A2")]
    [InlineData("E3")]
    public void A_module_is_set_replaced_and_removed(string text)
    {
        // Arrange
        var project = ProjectWithBoundaries();
        var boundary = BoundarySamples.Find(project, text);
        var otherVersions = (boundary.ConcurrencyToken, BoundarySamples.ListOf(project).ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken);

        foreach (var moduleName in new[] { "M1", "M2", null })
        {
            var version = boundary.ModuleConcurrencyToken;

            // Act
            VariantSamples.AssignBoundary(project, boundary, moduleName);

            // Assert
            Assert.Equal(VariantSamples.IdOf(project, moduleName), boundary.ModuleId);
            Assert.NotEqual(version, boundary.ModuleConcurrencyToken);
        }

        // Assert: no rule spans several boundaries, so the list keeps its version
        Assert.Equal(otherVersions, (boundary.ConcurrencyToken, BoundarySamples.ListOf(project).ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken));
    }

    [Fact]
    public void The_same_module_keeps_the_version()
    {
        // Arrange
        var project = ProjectWithBoundaries();
        var boundary = VariantSamples.AssignBoundary(project, BoundarySamples.Find(project, "C1"), "M1");
        var version = boundary.ModuleConcurrencyToken;

        // Act & Assert
        Assert.Equal(version, VariantSamples.AssignBoundary(project, boundary, "M1").ModuleConcurrencyToken);
    }

    [Fact]
    public void An_old_version_an_unknown_module_and_an_unknown_boundary_are_refused()
    {
        // Arrange
        var project = ProjectWithBoundaries();
        var boundary = BoundarySamples.Find(project, "C1");

        // Act
        var old = Assert.Throws<BusinessConflictException>(() => project.AssignBoundary(boundary.Id, VariantSamples.IdOf(project, "M1"), Guid.CreateVersion7()));
        var unknown = Assert.Throws<BusinessRuleValidationException>(() => project.AssignBoundary(boundary.Id, Guid.CreateVersion7(), boundary.ModuleConcurrencyToken));
        Assert.Throws<BusinessNotFoundException>(() => project.AssignBoundary(Guid.CreateVersion7(), null, boundary.ModuleConcurrencyToken));

        // Assert
        Assert.Equal((VariantPlan.EntryModuleChangedErrorCode, VariantPlan.ModuleNotFoundErrorCode), (old.Code?.Key, unknown.Code?.Key));
        Assert.Null(boundary.ModuleId);
    }

    private static Project ProjectWithBoundaries()
    {
        var project = BoundarySamples.ProjectWithAllTypes();
        VariantSamples.AddModules(project, "M1", "M2");
        return project;
    }
}

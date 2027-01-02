using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class IncludeModuleTests
{
    [Fact]
    public void A_module_goes_in_and_out_and_the_version_of_the_variant_stays()
    {
        // Arrange
        var project = ProjectWithVariants();
        var (variant, module) = (VariantSamples.Variant(project, "V1"), VariantSamples.Module(project, "M2"));
        var (variantVersion, planVersion) = (variant.ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken);

        // Act & Assert
        project.IncludeModule(variant.Id, module.Id, isIncluded: true);
        Assert.Equal([VariantSamples.Module(project, "M1").Id, module.Id], variant.ModuleIds);
        Assert.NotEqual(planVersion, VariantSamples.PlanOf(project).ConcurrencyToken);

        project.IncludeModule(variant.Id, module.Id, isIncluded: false);
        Assert.Equal([VariantSamples.Module(project, "M1").Id], variant.ModuleIds);
        Assert.Equal(variantVersion, variant.ConcurrencyToken);
        Assert.Empty(VariantSamples.Variant(project, "V2").ModuleIds);
    }

    [Theory]
    [InlineData("M1", true)]
    [InlineData("M2", false)]
    public void The_same_state_keeps_every_version(string module, bool isIncluded)
    {
        // Arrange
        var project = ProjectWithVariants();
        var variant = VariantSamples.Variant(project, "V1");
        var (modules, planVersion) = (variant.ModuleIds.ToList(), VariantSamples.PlanOf(project).ConcurrencyToken);

        // Act
        project.IncludeModule(variant.Id, VariantSamples.Module(project, module).Id, isIncluded);

        // Assert
        Assert.Equal(modules, variant.ModuleIds);
        Assert.Equal(planVersion, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void An_unknown_module_is_refused_and_an_unknown_variant_is_not_found(bool isIncluded)
    {
        // Arrange
        var project = ProjectWithVariants();
        var (variantId, moduleId) = (VariantSamples.Variant(project, "V1").Id, VariantSamples.Module(project, "M1").Id);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.IncludeModule(variantId, Guid.CreateVersion7(), isIncluded));
        Assert.Throws<BusinessNotFoundException>(() => project.IncludeModule(Guid.CreateVersion7(), moduleId, isIncluded));

        // Assert
        Assert.Equal(VariantPlan.ModuleNotFoundErrorCode, exception.Code?.Key);
    }

    private static Project ProjectWithVariants()
    {
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, "M1", "M2");
        VariantSamples.AddVariant(project, "V1", "M1");
        VariantSamples.AddVariant(project, "V2");
        return project;
    }
}

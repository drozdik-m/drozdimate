using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class RenameVariantTests
{
    [Fact]
    public void The_name_changes_with_the_versions_and_the_modules_stay()
    {
        // Arrange
        var project = VariantSamples.UserAccounts().Project;
        var variant = VariantSamples.Variant(project, "Basic user");
        var (modules, version, planVersion) = (variant.ModuleIds.ToList(), variant.ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken);

        // Act
        project.RenameVariant(variant.Id, VariantName.CreateOrThrow("Basic"), version);

        // Assert
        VariantSamples.AssertVariants(project, "Basic", "Full user management");
        Assert.Equal(modules, variant.ModuleIds);
        Assert.NotEqual(version, variant.ConcurrencyToken);
        Assert.NotEqual(planVersion, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Fact]
    public void An_old_version_a_taken_name_and_an_unknown_variant_are_refused()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddVariant(project, "V1");
        var variant = VariantSamples.AddVariant(project, "V2");

        // Act
        var old = Assert.Throws<BusinessConflictException>(() => project.RenameVariant(variant.Id, VariantName.CreateOrThrow("New"), Guid.CreateVersion7()));
        var taken = Assert.Throws<BusinessRuleValidationException>(() => project.RenameVariant(variant.Id, VariantName.CreateOrThrow("v1"), variant.ConcurrencyToken));
        Assert.Throws<BusinessNotFoundException>(() => project.RenameVariant(Guid.CreateVersion7(), VariantName.CreateOrThrow("New"), variant.ConcurrencyToken));

        // Assert
        Assert.Equal((VariantPlan.VariantChangedErrorCode, VariantPlan.VariantNameTakenErrorCode), (old.Code?.Key, taken.Code?.Key));
        VariantSamples.AssertVariants(project, "V1", "V2");
    }

    [Fact]
    public void The_own_name_in_another_case_is_allowed()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        var variant = VariantSamples.AddVariant(project, "basic");

        // Act
        project.RenameVariant(variant.Id, VariantName.CreateOrThrow("Basic"), variant.ConcurrencyToken);

        // Assert
        VariantSamples.AssertVariants(project, "Basic");
    }
}

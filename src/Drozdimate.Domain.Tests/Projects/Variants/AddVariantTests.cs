using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class AddVariantTests
{
    [Fact]
    public void A_new_variant_takes_the_last_place_without_modules()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, "Full");
        VariantSamples.AddVariant(project, "Basic", "Full");
        var version = VariantSamples.PlanOf(project).ConcurrencyToken;

        // Act: the name of a module is not taken for a variant
        var variant = project.AddVariant(VariantName.CreateOrThrow("Full"));

        // Assert
        VariantSamples.AssertVariants(project, "Basic", "Full");
        Assert.Empty(variant.ModuleIds);
        Assert.NotEqual(version, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Theory]
    [InlineData("Basic")]
    [InlineData("BASIC")]
    [InlineData("Ｂasic")]
    public void A_name_that_differs_only_in_case_or_width_is_taken(string name)
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddVariant(project, "Basic");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.AddVariant(VariantName.CreateOrThrow(name)));

        // Assert
        Assert.Equal(VariantPlan.VariantNameTakenErrorCode, exception.Code?.Key);
        Assert.Equal([$"Another variant of this project is already called “{name}”."], exception.DetailsDictionary[nameof(ProjectVariant.Name)]);
        VariantSamples.AssertVariants(project, "Basic");
    }

    [Fact]
    public void The_tenth_variant_is_added_and_one_more_changes_nothing()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        Array.ForEach([.. Enumerable.Range(1, 9)], e => VariantSamples.AddVariant(project, $"V{e}"));

        // Act
        VariantSamples.AddVariant(project, "V10");
        var version = VariantSamples.PlanOf(project).ConcurrencyToken;
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.AddVariant(VariantName.CreateOrThrow("V11")));

        // Assert
        Assert.Equal(VariantPlan.VariantLimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal((10, version), (VariantSamples.PlanOf(project).Variants.Count(), VariantSamples.PlanOf(project).ConcurrencyToken));
    }
}

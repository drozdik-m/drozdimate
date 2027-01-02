using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class AddModuleTests
{
    /// <summary>
    /// Gets the number of existing modules and the color of the next one.
    /// </summary>
    public static TheoryData<int, string> NextColors => new()
    {
        { 0, "violet" },
        { 1, "indigo" },
        { 9, "gray" },

        // All ten are used once, so the order starts again
        { 10, "violet" },
        { 11, "indigo" },
    };

    [Fact]
    public void A_new_module_takes_the_last_place_without_a_description()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, "M1");
        var version = VariantSamples.PlanOf(project).ConcurrencyToken;

        // Act
        var module = project.AddModule(ModuleName.CreateOrThrow("M2"));

        // Assert
        VariantSamples.AssertModules(project, "M1 M2");
        Assert.Equal(ModuleDescription.Empty, module.Description);
        Assert.NotEqual(Guid.Empty, module.ConcurrencyToken);
        Assert.NotEqual(version, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Theory]
    [MemberData(nameof(NextColors))]
    public void It_gets_the_first_color_that_the_fewest_modules_have(int existing, string expected)
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, [.. Enumerable.Range(1, existing).Select(e => $"M{e}")]);

        // Act
        var module = project.AddModule(ModuleName.CreateOrThrow("New"));

        // Assert
        Assert.Equal(expected, module.Color.Name.Key);
    }

    [Fact]
    public void A_color_that_became_free_is_used_again()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, "M1", "M2", "M3");
        project.RemoveModule(VariantSamples.Module(project, "M2").Id, new ModuleEntryCounts(0, 0, 0));

        // Act
        var module = project.AddModule(ModuleName.CreateOrThrow("New"));

        // Assert
        Assert.Equal(ModuleColor.Indigo, module.Color);
    }

    [Theory]
    [InlineData("Payments")]
    [InlineData("PAYMENTS")]
    [InlineData("Ｐayments")]
    public void A_name_that_differs_only_in_case_or_width_is_taken(string name)
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, "Payments");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.AddModule(ModuleName.CreateOrThrow(name)));

        // Assert
        Assert.Equal(VariantPlan.ModuleNameTakenErrorCode, exception.Code?.Key);
        Assert.Equal([$"Another module of this project is already called “{name}”."], exception.DetailsDictionary[nameof(ProjectModule.Name)]);
        VariantSamples.AssertModules(project, "Payments");
    }

    [Fact]
    public void The_thirtieth_module_is_added_and_one_more_changes_nothing()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, [.. Enumerable.Range(1, 29).Select(e => $"M{e}")]);

        // Act
        VariantSamples.AddModules(project, "M30");
        var version = VariantSamples.PlanOf(project).ConcurrencyToken;
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.AddModule(ModuleName.CreateOrThrow("M31")));

        // Assert
        Assert.Equal(VariantPlan.ModuleLimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal((30, version), (VariantSamples.PlanOf(project).Modules.Count(), VariantSamples.PlanOf(project).ConcurrencyToken));
    }
}

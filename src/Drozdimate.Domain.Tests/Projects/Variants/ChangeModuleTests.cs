using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class ChangeModuleTests
{
    /// <summary>
    /// Gets every method that changes the content of a module.
    /// </summary>
    public static TheoryData<string> Methods => [nameof(Project.RenameModule), nameof(Project.DescribeModule), nameof(Project.RecolorModule)];

    [Theory]
    [MemberData(nameof(Methods))]
    public void The_value_changes_with_the_versions_of_the_module_and_of_the_plan(string method)
    {
        // Arrange
        var project = ProjectWithModules();
        var module = VariantSamples.Module(project, "M2");
        var (moduleVersion, planVersion) = (module.ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken);

        // Act
        var changed = Change(project, method, module.Id, moduleVersion);

        // Assert: only the one value is new
        Assert.Same(module, changed);
        Assert.Equal(
            (method == nameof(Project.RenameModule), method == nameof(Project.DescribeModule), method == nameof(Project.RecolorModule)),
            (module.Name.Value == "New", module.Description.Value == "New", module.Color == ModuleColor.Pink));
        Assert.Equal(2, module.Position);
        Assert.NotEqual(moduleVersion, module.ConcurrencyToken);
        Assert.NotEqual(planVersion, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Theory]
    [MemberData(nameof(Methods))]
    public void An_old_version_is_refused_and_an_unknown_module_is_not_found(string method)
    {
        // Arrange
        var project = ProjectWithModules();
        var module = VariantSamples.Module(project, "M2");
        var oldVersion = module.ConcurrencyToken;
        project.DescribeModule(module.Id, ModuleDescription.CreateOrThrow("By someone else"), oldVersion);
        var version = module.ConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => Change(project, method, module.Id, oldVersion));
        Assert.Throws<BusinessNotFoundException>(() => Change(project, method, Guid.CreateVersion7(), version));

        // Assert
        Assert.Equal(VariantPlan.ModuleChangedErrorCode, exception.Code?.Key);
        Assert.Equal(("M2", "By someone else", version), (module.Name.Value, module.Description.Value, module.ConcurrencyToken));
    }

    [Fact]
    public void A_name_of_another_module_is_taken_but_its_own_in_another_case_is_not()
    {
        // Arrange
        var project = ProjectWithModules();
        var module = VariantSamples.Module(project, "M2");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.RenameModule(module.Id, ModuleName.CreateOrThrow("m1"), module.ConcurrencyToken));
        project.RenameModule(module.Id, ModuleName.CreateOrThrow("m2"), module.ConcurrencyToken);

        // Assert
        Assert.Equal(VariantPlan.ModuleNameTakenErrorCode, exception.Code?.Key);
        VariantSamples.AssertModules(project, "M1 m2 M3");
    }

    [Fact]
    public void Two_modules_may_have_the_same_color()
    {
        // Arrange
        var project = ProjectWithModules();
        var (first, second) = (VariantSamples.Module(project, "M1"), VariantSamples.Module(project, "M2"));

        // Act
        project.RecolorModule(second.Id, first.Color, second.ConcurrencyToken);

        // Assert
        Assert.Equal(first.Color, second.Color);
    }

    private static Project ProjectWithModules()
    {
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, "M1", "M2", "M3");
        return project;
    }

    private static ProjectModule Change(Project project, string method, Guid moduleId, Guid version) => method switch
    {
        nameof(Project.RenameModule) => project.RenameModule(moduleId, ModuleName.CreateOrThrow("New"), version),
        nameof(Project.DescribeModule) => project.DescribeModule(moduleId, ModuleDescription.CreateOrThrow("New"), version),
        nameof(Project.RecolorModule) => project.RecolorModule(moduleId, ModuleColor.Pink, version),
        _ => throw new ArgumentOutOfRangeException(nameof(method), method, "Unknown method."),
    };
}

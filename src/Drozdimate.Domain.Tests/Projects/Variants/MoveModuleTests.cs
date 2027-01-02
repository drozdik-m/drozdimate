using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class MoveModuleTests
{
    /// <summary>
    /// Gets every move in a list of four: the module, the one to follow, and the expected order.
    /// </summary>
    public static TheoryData<string, string?, string> Moves => new()
    {
        { "M1", "M2", "M2 M1 M3 M4" },
        { "M1", "M3", "M2 M3 M1 M4" },
        { "M1", "M4", "M2 M3 M4 M1" },
        { "M2", null, "M2 M1 M3 M4" },
        { "M2", "M3", "M1 M3 M2 M4" },
        { "M2", "M4", "M1 M3 M4 M2" },
        { "M3", null, "M3 M1 M2 M4" },
        { "M3", "M1", "M1 M3 M2 M4" },
        { "M4", null, "M4 M1 M2 M3" },
        { "M4", "M1", "M1 M4 M2 M3" },
        { "M4", "M2", "M1 M2 M4 M3" },
    };

    [Theory]
    [MemberData(nameof(Moves))]
    public void The_module_takes_its_place_and_keeps_its_version(string name, string? after, string expected)
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, "M1", "M2", "M3", "M4");
        var module = VariantSamples.Module(project, name);
        var (moduleVersion, planVersion) = (module.ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken);

        // Act
        project.MoveModule(module.Id, VariantSamples.IdOf(project, after));

        // Assert
        VariantSamples.AssertModules(project, expected);
        Assert.Equal(moduleVersion, module.ConcurrencyToken);
        Assert.NotEqual(planVersion, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Theory]
    [InlineData("M1", null)]
    [InlineData("M2", "M1")]
    [InlineData("M3", "M2")]
    public void The_same_place_changes_nothing(string name, string? after)
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, "M1", "M2", "M3");
        var version = VariantSamples.PlanOf(project).ConcurrencyToken;

        // Act
        project.MoveModule(VariantSamples.Module(project, name).Id, VariantSamples.IdOf(project, after));

        // Assert
        VariantSamples.AssertModules(project, "M1 M2 M3");
        Assert.Equal(version, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Fact]
    public void A_module_to_follow_that_is_gone_or_the_module_itself_is_refused()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        VariantSamples.AddModules(project, "M1", "M2", "M3");
        var id = VariantSamples.Module(project, "M2").Id;

        // Act
        var gone = Assert.Throws<BusinessConflictException>(() => project.MoveModule(id, Guid.CreateVersion7()));
        var itself = Assert.Throws<BusinessConflictException>(() => project.MoveModule(id, id));
        Assert.Throws<BusinessNotFoundException>(() => project.MoveModule(Guid.CreateVersion7(), null));

        // Assert
        Assert.Equal(VariantPlan.ModuleMoveTargetChangedErrorCode, gone.Code?.Key);
        Assert.Equal(VariantPlan.ModuleMoveTargetChangedErrorCode, itself.Code?.Key);
        VariantSamples.AssertModules(project, "M1 M2 M3");
    }
}

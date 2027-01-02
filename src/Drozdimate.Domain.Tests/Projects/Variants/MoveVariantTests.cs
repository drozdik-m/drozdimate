using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class MoveVariantTests
{
    /// <summary>
    /// Gets every move in a list of three: the variant, the one to follow, and the expected order.
    /// </summary>
    public static TheoryData<string, string?, string[]> Moves => new()
    {
        { "V1", "V2", ["V2", "V1", "V3"] },
        { "V1", "V3", ["V2", "V3", "V1"] },
        { "V2", null, ["V2", "V1", "V3"] },
        { "V2", "V3", ["V1", "V3", "V2"] },
        { "V3", null, ["V3", "V1", "V2"] },
        { "V3", "V1", ["V1", "V3", "V2"] },
    };

    [Theory]
    [MemberData(nameof(Moves))]
    public void The_variant_takes_its_place_and_keeps_its_version(string name, string? after, string[] expected)
    {
        // Arrange
        var project = ProjectWithVariants();
        var variant = VariantSamples.Variant(project, name);
        var (version, planVersion) = (variant.ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken);

        // Act
        project.MoveVariant(variant.Id, after is null ? null : VariantSamples.Variant(project, after).Id);

        // Assert
        VariantSamples.AssertVariants(project, expected);
        Assert.Equal(version, variant.ConcurrencyToken);
        Assert.NotEqual(planVersion, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Theory]
    [InlineData("V1", null)]
    [InlineData("V2", "V1")]
    public void The_same_place_changes_nothing(string name, string? after)
    {
        // Arrange
        var project = ProjectWithVariants();
        var version = VariantSamples.PlanOf(project).ConcurrencyToken;

        // Act
        project.MoveVariant(VariantSamples.Variant(project, name).Id, after is null ? null : VariantSamples.Variant(project, after).Id);

        // Assert
        VariantSamples.AssertVariants(project, "V1", "V2", "V3");
        Assert.Equal(version, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Fact]
    public void A_variant_to_follow_that_is_gone_is_refused()
    {
        // Arrange
        var project = ProjectWithVariants();
        var id = VariantSamples.Variant(project, "V2").Id;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.MoveVariant(id, Guid.CreateVersion7()));
        Assert.Throws<BusinessNotFoundException>(() => project.MoveVariant(Guid.CreateVersion7(), null));

        // Assert
        Assert.Equal(VariantPlan.VariantMoveTargetChangedErrorCode, exception.Code?.Key);
        VariantSamples.AssertVariants(project, "V1", "V2", "V3");
    }

    private static Project ProjectWithVariants()
    {
        var project = new WorkItemTree().Project;
        Array.ForEach(["V1", "V2", "V3"], e => VariantSamples.AddVariant(project, e));
        return project;
    }
}

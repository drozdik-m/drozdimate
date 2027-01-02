using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class DuplicateVariantTests
{
    private static readonly string Name60 = new('n', 60);

    /// <summary>
    /// Gets the name of the original, the names of other variants, and the name of the copy.
    /// </summary>
    /// <remarks>
    /// <c>copyName.test.ts</c> has the same cases, because the browser shows the copy before it is stored.
    /// </remarks>
    public static TheoryData<string, string[], string> Names => new()
    {
        { "Basic user", [], "Basic user (2)" },
        { "Basic user (2)", [], "Basic user (3)" },
        { "Basic user", ["Basic user (2)", "Basic user (3)"], "Basic user (4)" },
        { "Basic user", ["BASIC USER (2)"], "Basic user (3)" },
        { "Basic user (9)", [], "Basic user (10)" },

        // Only a number in brackets after a space counts
        { "Basic user(2)", [], "Basic user(2) (2)" },
        { "Basic user (new)", [], "Basic user (new) (2)" },
        { "(2)", [], "(2) (2)" },

        // At most 60 characters, and no half emoji or space before the number
        { Name60, [], new string('n', 56) + " (2)" },
        { new string('n', 55) + "🌱nnn", [], new string('n', 55) + " (2)" },
        { new string('n', 55) + " nnnn", [], new string('n', 55) + " (2)" },
        { new string('n', 56) + " (9)", [], new string('n', 55) + " (10)" },
    };

    [Fact]
    public void The_copy_follows_the_original_with_the_same_modules()
    {
        // Arrange
        var project = VariantSamples.UserAccounts().Project;
        var original = VariantSamples.Variant(project, "Basic user");
        project.IncludeModule(original.Id, VariantSamples.Module(project, "Single sign-on").Id, isIncluded: true);
        var (version, planVersion) = (original.ConcurrencyToken, VariantSamples.PlanOf(project).ConcurrencyToken);

        // Act
        var copy = project.DuplicateVariant(original.Id);

        // Assert
        VariantSamples.AssertVariants(project, "Basic user", "Basic user (2)", "Full user management");
        Assert.Equal(original.ModuleIds, copy.ModuleIds);
        Assert.NotEqual(original.Id, copy.Id);
        Assert.Empty(original.Modules.Select(e => e.Id).Intersect(copy.Modules.Select(e => e.Id)));
        Assert.Equal(version, original.ConcurrencyToken);
        Assert.NotEqual(planVersion, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Theory]
    [MemberData(nameof(Names))]
    public void The_copy_has_the_next_free_number(string name, string[] others, string expected)
    {
        // Arrange
        var project = new WorkItemTree().Project;
        var original = VariantSamples.AddVariant(project, name);
        Array.ForEach(others, e => VariantSamples.AddVariant(project, e));

        // Act
        var copy = project.DuplicateVariant(original.Id);

        // Assert
        Assert.Equal(expected, copy.Name.Value);
    }

    [Fact]
    public void The_copy_may_be_the_tenth_and_one_more_changes_nothing()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        Array.ForEach([.. Enumerable.Range(1, 9)], e => VariantSamples.AddVariant(project, $"V{e}"));
        var id = VariantSamples.Variant(project, "V1").Id;

        // Act
        project.DuplicateVariant(id);
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.DuplicateVariant(id));
        Assert.Throws<BusinessNotFoundException>(() => project.DuplicateVariant(Guid.CreateVersion7()));

        // Assert
        Assert.Equal(VariantPlan.VariantLimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal(10, VariantSamples.PlanOf(project).Variants.Count());
    }
}

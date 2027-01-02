using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Variants;

public class RemoveVariantTests
{
    [Theory]
    [InlineData("V1", new[] { "V2", "V3" })]
    [InlineData("V2", new[] { "V1", "V3" })]
    [InlineData("V3", new[] { "V1", "V2" })]
    public void The_gap_closes(string name, string[] expected)
    {
        // Arrange
        var project = new WorkItemTree().Project;
        Array.ForEach(["V1", "V2", "V3"], e => VariantSamples.AddVariant(project, e));
        var version = VariantSamples.PlanOf(project).ConcurrencyToken;

        // Act
        project.RemoveVariant(VariantSamples.Variant(project, name).Id);

        // Assert
        VariantSamples.AssertVariants(project, expected);
        Assert.NotEqual(version, VariantSamples.PlanOf(project).ConcurrencyToken);
    }

    [Fact]
    public void Modules_and_entries_stay()
    {
        // Arrange
        var tree = VariantSamples.UserAccounts();
        var (modules, entries) = (VariantSamples.PlanOf(tree.Project).Modules.ToList(), VariantSamples.OwnModules(tree));

        // Act
        tree.Project.RemoveVariant(VariantSamples.Variant(tree.Project, "Basic user").Id);

        // Assert
        Assert.Equal(modules, VariantSamples.PlanOf(tree.Project).Modules);
        Assert.Equal(entries, VariantSamples.OwnModules(tree));
    }

    [Fact]
    public void An_unknown_variant_is_not_found()
        => Assert.Throws<BusinessNotFoundException>(() => new WorkItemTree().Project.RemoveVariant(Guid.CreateVersion7()));
}

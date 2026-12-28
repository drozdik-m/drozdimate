using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Risks;

public class RemoveRiskTests
{
    [Theory]
    [InlineData("R1", "R2 R3")]
    [InlineData("R2", "R1 R3")]
    [InlineData("R3", "R1 R2")]
    public void The_gap_closes_and_the_list_version_changes(string text, string expected)
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var listVersion = RiskSamples.ListOf(project).ConcurrencyToken;

        // Act
        project.RemoveRisk(RiskSamples.Find(project, text).Id);

        // Assert
        Assert.NotEqual(listVersion, RiskSamples.ListOf(project).ConcurrencyToken);
        RiskSamples.AssertRisks(project, expected);
    }

    [Fact]
    public void The_copy_has_every_value_and_names_the_former_neighbors_from_the_nearest()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Complete(tree, "R3");
        Guid[] previousIds = [RiskSamples.Find(tree.Project, "R2").Id, RiskSamples.Find(tree.Project, "R1").Id];

        // Act
        var deleted = tree.Project.RemoveRisk(risk.Id);

        // Assert
        Assert.Equal(previousIds, deleted.PreviousRiskIds);
        Assert.All(RiskSamples.ContentOf(risk), e => Assert.Equal(e.Value, typeof(DeletedRisk).GetProperty(e.Key)?.GetValue(deleted)));
    }

    [Fact]
    public void The_only_risk_can_be_removed()
    {
        // Arrange
        var project = RiskSamples.EmptyTree().Project;
        var only = RiskSamples.Add(project, "R1")[0];

        // Act
        var deleted = project.RemoveRisk(only.Id);

        // Assert
        Assert.Empty(deleted.PreviousRiskIds);
        Assert.Empty(RiskSamples.ListOf(project).Risks);
    }

    [Fact]
    public void An_unknown_risk_is_not_found()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.RemoveRisk(Guid.CreateVersion7()));
    }
}

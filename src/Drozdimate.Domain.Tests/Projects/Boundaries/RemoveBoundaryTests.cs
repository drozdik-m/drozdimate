using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Risks;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class RemoveBoundaryTests
{
    [Theory]
    [InlineData("A1", "A2 A3")]
    [InlineData("A2", "A1 A3")]
    [InlineData("A3", "A1 A2")]
    public void The_gap_closes_and_the_list_version_changes(string text, string expected)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;

        // Act
        project.RemoveBoundary(BoundarySamples.Find(project, text).Id);

        // Assert
        Assert.NotEqual(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", expected, "E1 E2 E3");
    }

    [Fact]
    public void The_copy_is_complete_and_names_the_former_neighbors_from_the_nearest()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.SetSource(project, "C3", "Brief");
        project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow("Why"), boundary.ConcurrencyToken);
        Guid[] previousIds = [BoundarySamples.Find(project, "C2").Id, BoundarySamples.Find(project, "C1").Id];

        // Act
        var deleted = project.RemoveBoundary(boundary.Id);

        // Assert
        Assert.Equal(
            (BoundaryType.Constraint, "C3", "Why", (Guid?)BoundarySamples.Document(project, "Brief").Id),
            (deleted.Type, deleted.Text.Value, deleted.Description.Value, deleted.SourceDocumentId));
        Assert.Equal(previousIds, deleted.PreviousBoundaryIds);
    }

    [Fact]
    public void The_only_boundary_can_be_removed()
    {
        // Arrange
        var project = BoundarySamples.EmptyProject();
        var only = BoundarySamples.Add(project, BoundaryType.Exclusion, "E1")[0];

        // Act
        var deleted = project.RemoveBoundary(only.Id);

        // Assert
        Assert.Empty(deleted.PreviousBoundaryIds);
        BoundarySamples.AssertBoundaries(project, string.Empty, string.Empty, string.Empty);
    }

    [Fact]
    public void An_unknown_boundary_is_not_found()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.RemoveBoundary(Guid.CreateVersion7()));
    }

    [Fact]
    public void The_copy_names_the_risks_that_were_linked()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        Guid[] linked = [RiskSamples.LinkBoundary(project, "R1", "A1").Id, RiskSamples.LinkBoundary(project, "R3", "A1").Id];
        RiskSamples.LinkBoundary(project, "R2", "E1");

        // Act
        var deleted = project.RemoveBoundary(BoundarySamples.Find(project, "A1").Id);
        var withoutRisks = project.RemoveBoundary(BoundarySamples.Find(project, "C1").Id);

        // Assert
        Assert.Equal(linked, deleted.LinkedRiskIds);
        Assert.Empty(withoutRisks.LinkedRiskIds);
    }
}

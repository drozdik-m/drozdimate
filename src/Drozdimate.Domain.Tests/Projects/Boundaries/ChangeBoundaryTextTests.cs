using Drozdimate.Domain.Projects.Boundaries;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class ChangeBoundaryTextTests
{
    [Fact]
    public void The_text_and_the_version_of_the_boundary_change_and_nothing_else()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.SetSource(project, "A2", "Brief");
        var (version, source, listVersion) = (boundary.ConcurrencyToken, boundary.SourceDocumentId, BoundarySamples.ListOf(project).ConcurrencyToken);

        // Act
        var changed = project.ChangeBoundaryText(boundary.Id, BoundaryText.CreateOrThrow("A2b"), version);

        // Assert
        Assert.Same(boundary, changed);
        Assert.NotEqual(version, changed.ConcurrencyToken);
        Assert.Equal(source, changed.SourceDocumentId);
        Assert.Equal(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2b A3", "E1 E2 E3");
    }

    [Fact]
    public void An_old_version_is_refused_and_the_text_stays()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.Find(project, "C1");
        var staleVersion = boundary.ConcurrencyToken;
        project.ChangeBoundaryText(boundary.Id, BoundaryText.CreateOrThrow("C1b"), staleVersion);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.ChangeBoundaryText(boundary.Id, BoundaryText.CreateOrThrow("C1c"), staleVersion));

        // Assert
        Assert.Equal(BoundaryList.BoundaryChangedErrorCode, exception.Code?.Key);
        Assert.Equal("C1b", boundary.Text.Value);
    }

    [Fact]
    public void An_unknown_boundary_is_not_found()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.ChangeBoundaryText(Guid.CreateVersion7(), BoundaryText.CreateOrThrow("C1"), Guid.CreateVersion7()));
    }
}

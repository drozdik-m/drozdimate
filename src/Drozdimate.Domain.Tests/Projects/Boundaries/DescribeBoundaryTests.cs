using Drozdimate.Domain.Projects.Boundaries;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class DescribeBoundaryTests
{
    [Theory]
    [InlineData("Agreed on Monday.\n\nSee chapter 3.")]
    [InlineData("")]
    public void The_description_and_the_version_of_the_boundary_change(string value)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.Find(project, "E2");
        project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow("Old"), boundary.ConcurrencyToken);
        var (version, listVersion) = (boundary.ConcurrencyToken, BoundarySamples.ListOf(project).ConcurrencyToken);

        // Act
        var changed = project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow(value), version);

        // Assert
        Assert.Same(boundary, changed);
        Assert.Equal(value, changed.Description.Value);
        Assert.NotEqual(version, changed.ConcurrencyToken);
        Assert.Equal(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void An_old_version_is_refused_and_the_description_stays()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.Find(project, "C1");
        var staleVersion = boundary.ConcurrencyToken;
        project.ChangeBoundaryText(boundary.Id, BoundaryText.CreateOrThrow("C1b"), staleVersion);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow("New"), staleVersion));

        // Assert
        Assert.Equal(BoundaryList.BoundaryChangedErrorCode, exception.Code?.Key);
        Assert.Equal(BoundaryDescription.Empty, boundary.Description);
    }

    [Fact]
    public void An_unknown_boundary_is_not_found()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.DescribeBoundary(Guid.CreateVersion7(), BoundaryDescription.Empty, Guid.CreateVersion7()));
    }
}

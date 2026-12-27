using Drozdimate.Domain.Projects.Boundaries;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class RestoreBoundaryTests
{
    [Theory]
    [InlineData("A1")]
    [InlineData("A2")]
    [InlineData("A3")]
    public void The_boundary_returns_to_its_place_with_its_content_and_a_new_id(string text)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.SetSource(project, text, "Brief");
        project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow("Why"), boundary.ConcurrencyToken);
        var deleted = project.RemoveBoundary(boundary.Id);
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;

        // Act
        var restored = project.RestoreBoundary(deleted);

        // Assert
        Assert.False(restored.SourceRemoved);
        Assert.NotEqual(boundary.Id, restored.Boundary.Id);
        Assert.Equal(
            (boundary.Type, boundary.Position, boundary.Text, boundary.Description, boundary.SourceDocumentId),
            (restored.Boundary.Type, restored.Boundary.Position, restored.Boundary.Text, restored.Boundary.Description, restored.Boundary.SourceDocumentId));
        Assert.NotEqual(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void It_follows_the_nearest_former_neighbor_that_is_still_in_the_group()
    {
        // Arrange: of the neighbors A3, A2 and A1, one is deleted and one is in another group
        var project = BoundarySamples.ProjectWithAllTypes();
        var deleted = project.RemoveBoundary(BoundarySamples.Add(project, BoundaryType.Assumption, "A4")[0].Id);
        BoundarySamples.Add(project, BoundaryType.Assumption, "A5");
        project.RemoveBoundary(BoundarySamples.Find(project, "A3").Id);
        project.ChangeBoundaryType(BoundarySamples.Find(project, "A2").Id, BoundaryType.Constraint);

        // Act
        project.RestoreBoundary(deleted);

        // Assert
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3 A2", "A1 A4 A5", "E1 E2 E3");
    }

    [Fact]
    public void Without_a_former_neighbor_it_takes_the_first_place()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var deleted = project.RemoveBoundary(BoundarySamples.Find(project, "E2").Id);
        project.RemoveBoundary(BoundarySamples.Find(project, "E1").Id);

        // Act
        project.RestoreBoundary(deleted);

        // Assert
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E2 E3");
    }

    [Fact]
    public void Neighbors_deleted_one_after_another_return_in_any_order()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var first = project.RemoveBoundary(BoundarySamples.Find(project, "C1").Id);
        var second = project.RemoveBoundary(BoundarySamples.Find(project, "C2").Id);

        // Act
        project.RestoreBoundary(second);
        project.RestoreBoundary(first);

        // Assert
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void A_source_that_was_deleted_is_left_out_and_reported()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var deleted = project.RemoveBoundary(BoundarySamples.SetSource(project, "C2", "Brief").Id);
        var brief = BoundarySamples.Document(project, "Brief");
        project.RemoveDocument(brief.Id, brief.ConcurrencyToken);

        // Act
        var restored = project.RestoreBoundary(deleted);

        // Assert
        Assert.True(restored.SourceRemoved);
        Assert.Null(restored.Boundary.SourceDocumentId);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void At_the_limit_it_is_refused()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var deleted = project.RemoveBoundary(BoundarySamples.Find(project, "C1").Id);
        BoundarySamples.FillUpTo(project, BoundaryType.Exclusion, total: BoundaryList.MaxBoundaries);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.RestoreBoundary(deleted));

        // Assert
        Assert.Equal(BoundaryList.LimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal(["C2", "C3"], BoundarySamples.Texts(project, BoundaryType.Constraint));
    }

    [Fact]
    public void The_copy_holds_every_property_of_a_boundary()
    {
        // Arrange: the id and the version are new after a restore, and the position follows from the neighbors
        string[] notCopied = [nameof(ProjectBoundary.Id), nameof(ProjectBoundary.ConcurrencyToken), nameof(ProjectBoundary.Position)];

        // Act
        var copied = typeof(DeletedBoundary).GetProperties().Select(e => e.Name).Except([nameof(DeletedBoundary.PreviousBoundaryIds)]);

        // Assert: a property missing here would be lost by an undo
        Assert.Equal(typeof(ProjectBoundary).GetProperties().Select(e => e.Name).Except(notCopied).Order(), copied.Order());
    }
}

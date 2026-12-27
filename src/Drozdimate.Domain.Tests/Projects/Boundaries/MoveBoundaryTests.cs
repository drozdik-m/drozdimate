using Drozdimate.Domain.Projects.Boundaries;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class MoveBoundaryTests
{
    [Theory]
    [InlineData("A1", "A2", "A2 A1 A3")]
    [InlineData("A1", "A3", "A2 A3 A1")]
    [InlineData("A2", null, "A2 A1 A3")]
    [InlineData("A2", "A3", "A1 A3 A2")]
    [InlineData("A3", null, "A3 A1 A2")]
    [InlineData("A3", "A1", "A1 A3 A2")]
    public void Within_a_type_the_others_make_room(string text, string? after, string expected)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.Find(project, text);
        var (version, listVersion) = (boundary.ConcurrencyToken, BoundarySamples.ListOf(project).ConcurrencyToken);

        // Act
        var moved = project.MoveBoundary(boundary.Id, BoundaryType.Assumption, IdOf(after));

        // Assert
        Assert.Same(boundary, moved);
        Assert.Equal(version, moved.ConcurrencyToken);
        Assert.NotEqual(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", expected, "E1 E2 E3");

        Guid? IdOf(string? neighbor) => neighbor is not null ? BoundarySamples.Find(project, neighbor).Id : null;
    }

    [Theory]
    [InlineData(null, "A2 C1 C2 C3")]
    [InlineData("C1", "C1 A2 C2 C3")]
    [InlineData("C2", "C1 C2 A2 C3")]
    [InlineData("C3", "C1 C2 C3 A2")]
    public void Into_another_type_it_keeps_its_content_and_version_and_the_gap_closes(string? after, string expected)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.SetSource(project, "A2", "Brief");
        project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow("Why"), boundary.ConcurrencyToken);
        var content = (boundary.Text, boundary.Description, boundary.SourceDocumentId, boundary.ConcurrencyToken);
        Guid? afterId = after is not null ? BoundarySamples.Find(project, after).Id : null;

        // Act
        project.MoveBoundary(boundary.Id, BoundaryType.Constraint, afterId);

        // Assert
        Assert.Equal(content, (boundary.Text, boundary.Description, boundary.SourceDocumentId, boundary.ConcurrencyToken));
        BoundarySamples.AssertBoundaries(project, expected, "A1 A3", "E1 E2 E3");
    }

    [Fact]
    public void An_empty_type_takes_a_boundary_by_both_moves()
    {
        // Arrange
        var project = BoundarySamples.EmptyProject();
        var added = BoundarySamples.Add(project, BoundaryType.Assumption, "A1", "A2");

        // Act
        project.MoveBoundary(added[0].Id, BoundaryType.Constraint, afterBoundaryId: null);
        project.ChangeBoundaryType(added[1].Id, BoundaryType.Exclusion);

        // Assert
        BoundarySamples.AssertBoundaries(project, "A1", string.Empty, "A2");
    }

    [Theory]
    [InlineData("A1", null)]
    [InlineData("A2", "A1")]
    [InlineData("A3", "A2")]
    public void The_same_place_changes_nothing(string text, string? after)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;
        Guid? afterId = after is not null ? BoundarySamples.Find(project, after).Id : null;

        // Act
        project.MoveBoundary(BoundarySamples.Find(project, text).Id, BoundaryType.Assumption, afterId);

        // Assert
        Assert.Equal(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Theory]
    [InlineData("deleted")]
    [InlineData("in another type")]
    [InlineData("the boundary itself")]
    public void A_neighbor_that_is_not_in_the_target_refuses_the_move(string neighbor)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.Find(project, "A2");
        var afterId = neighbor switch
        {
            "deleted" => Guid.CreateVersion7(),
            "in another type" => BoundarySamples.Find(project, "C1").Id,
            _ => boundary.Id,
        };

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.MoveBoundary(boundary.Id, BoundaryType.Assumption, afterId));

        // Assert
        Assert.Equal(BoundaryList.MoveTargetChangedErrorCode, exception.Code?.Key);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void A_change_of_the_type_makes_it_the_last_one_there()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.Find(project, "A1");
        var (version, listVersion) = (boundary.ConcurrencyToken, BoundarySamples.ListOf(project).ConcurrencyToken);

        // Act
        var moved = project.ChangeBoundaryType(boundary.Id, BoundaryType.Exclusion);

        // Assert
        Assert.Same(boundary, moved);
        Assert.Equal(version, moved.ConcurrencyToken);
        Assert.NotEqual(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A2 A3", "E1 E2 E3 A1");
    }

    [Fact]
    public void The_type_it_already_has_changes_nothing()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;

        // Act
        project.ChangeBoundaryType(BoundarySamples.Find(project, "A1").Id, BoundaryType.Assumption);

        // Assert
        Assert.Equal(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void An_unknown_boundary_is_not_found()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.MoveBoundary(Guid.CreateVersion7(), BoundaryType.Constraint, afterBoundaryId: null));
        Assert.Throws<BusinessNotFoundException>(() => project.ChangeBoundaryType(Guid.CreateVersion7(), BoundaryType.Constraint));
    }
}

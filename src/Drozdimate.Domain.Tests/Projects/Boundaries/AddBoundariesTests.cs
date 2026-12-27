using Drozdimate.Domain.Projects.Boundaries;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class AddBoundariesTests
{
    [Fact]
    public void A_new_project_has_no_boundaries()
    {
        // Act
        var project = BoundarySamples.EmptyProject();

        // Assert
        Assert.Empty(BoundarySamples.ListOf(project).Boundaries);
    }

    [Fact]
    public void One_boundary_becomes_the_last_of_its_type_without_details()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();

        // Act
        var added = Assert.Single(BoundarySamples.Add(project, BoundaryType.Assumption, "A4"));

        // Assert
        Assert.Equal((BoundaryType.Assumption, 4, "A4"), (added.Type, added.Position, added.Text.Value));
        Assert.Equal(BoundaryDescription.Empty, added.Description);
        Assert.Null(added.SourceDocumentId);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3 A4", "E1 E2 E3");
    }

    [Fact]
    public void Several_boundaries_keep_their_order_also_with_the_same_text()
    {
        // Arrange
        var project = BoundarySamples.EmptyProject();
        BoundarySamples.Add(project, BoundaryType.Exclusion, "E1");

        // Act
        var added = BoundarySamples.Add(project, BoundaryType.Exclusion, "E2", "E1", "E3");

        // Assert
        Assert.Equal([2, 3, 4], added.Select(e => e.Position));
        BoundarySamples.AssertBoundaries(project, string.Empty, string.Empty, "E1 E2 E1 E3");
    }

    [Fact]
    public void The_version_of_the_list_changes_and_those_of_the_project_stay()
    {
        // Arrange
        var project = BoundarySamples.EmptyProject();
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;
        var projectVersions = (project.ConcurrencyToken, project.AreasConcurrencyToken, project.DocumentsConcurrencyToken, project.WorkBreakdown!.ConcurrencyToken);

        // Act
        BoundarySamples.Add(project, BoundaryType.Constraint, "C1");

        // Assert
        Assert.NotEqual(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        Assert.Equal(projectVersions, (project.ConcurrencyToken, project.AreasConcurrencyToken, project.DocumentsConcurrencyToken, project.WorkBreakdown.ConcurrencyToken));
    }

    [Fact]
    public void The_limit_counts_all_types_together()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        BoundarySamples.FillUpTo(project, BoundaryType.Constraint, total: 499);

        // Act
        BoundarySamples.Add(project, BoundaryType.Exclusion, "The 500th");
        var exception = Assert.Throws<BusinessRuleValidationException>(() => BoundarySamples.Add(project, BoundaryType.Assumption, "The 501st"));

        // Assert
        Assert.Equal(BoundaryList.LimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal("A project can have at most 500 boundaries.", exception.Message);
        Assert.Equal(500, BoundarySamples.ListOf(project).Boundaries.Count());
    }

    [Fact]
    public void Several_boundaries_beyond_the_limit_change_nothing()
    {
        // Arrange
        var project = BoundarySamples.EmptyProject();
        BoundarySamples.FillUpTo(project, BoundaryType.Constraint, total: 498);
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;

        // Act
        Action act = () => BoundarySamples.Add(project, BoundaryType.Exclusion, "E1", "E2", "E3");

        // Assert
        Assert.Throws<BusinessRuleValidationException>(act);
        Assert.Empty(BoundarySamples.Texts(project, BoundaryType.Exclusion));
        Assert.Equal(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
    }
}

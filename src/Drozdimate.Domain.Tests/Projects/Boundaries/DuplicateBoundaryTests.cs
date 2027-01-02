using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Tests.Projects.Documents;
using Drozdimate.Domain.Tests.Projects.Variants;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class DuplicateBoundaryTests
{
    [Theory]
    [InlineData("A1", "A1 A1 A2 A3")]
    [InlineData("A2", "A1 A2 A2 A3")]
    [InlineData("A3", "A1 A2 A3 A3")]
    public void The_copy_follows_the_original_and_the_later_ones_make_room(string text, string expected)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var original = BoundarySamples.Find(project, text);
        var (position, listVersion) = (original.Position, BoundarySamples.ListOf(project).ConcurrencyToken);

        // Act
        var copy = project.DuplicateBoundary(original.Id);

        // Assert
        Assert.Equal((position, position + 1), (original.Position, copy.Position));
        Assert.Contains(copy, BoundarySamples.ListOf(project).Boundaries);
        Assert.NotEqual(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", expected, "E1 E2 E3");
    }

    [Fact]
    public void Everything_but_the_id_the_versions_and_the_place_is_copied()
    {
        // Arrange: no value is a default, so a property that is not copied shows
        var project = BoundarySamples.ProjectWithAllTypes();
        var original = BoundarySamples.SetSource(project, "E2", "Brief");
        project.DescribeBoundary(original.Id, BoundaryDescription.CreateOrThrow("Why"), original.ConcurrencyToken);
        VariantSamples.AddModules(project, "M1");
        VariantSamples.AssignBoundary(project, original, "M1");
        string[] notCopied = [nameof(ProjectBoundary.Id), nameof(ProjectBoundary.ConcurrencyToken), nameof(ProjectBoundary.ModuleConcurrencyToken), nameof(ProjectBoundary.Position)];

        // Act
        var copy = project.DuplicateBoundary(original.Id);

        // Assert: a property added to a boundary later is compared too
        Assert.All(
            typeof(ProjectBoundary).GetProperties(),
            property => Assert.Equal(!notCopied.Contains(property.Name), Equals(property.GetValue(original), property.GetValue(copy))));
    }

    [Fact]
    public void A_boundary_without_details_gets_a_copy_without_details()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();

        // Act
        var copy = project.DuplicateBoundary(BoundarySamples.Find(project, "C1").Id);

        // Assert
        Assert.Equal((BoundaryDescription.Empty, null), (copy.Description, copy.SourceDocumentId));
    }

    [Fact]
    public void An_outdated_source_is_copied()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var original = BoundarySamples.SetSource(project, "C1", "Brief");
        var brief = BoundarySamples.Document(project, "Brief");
        project.MarkDocument(brief.Id, ProjectDocumentState.Outdated, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Act
        var copy = project.DuplicateBoundary(original.Id);

        // Assert
        Assert.Equal(brief.Id, copy.SourceDocumentId);
    }

    [Fact]
    public void The_original_keeps_everything_when_it_is_copied_and_when_the_copy_changes()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var original = BoundarySamples.SetSource(project, "C2", "Brief");
        var before = Values();

        // Act
        var copy = project.DuplicateBoundary(original.Id);
        project.ChangeBoundaryText(copy.Id, BoundaryText.CreateOrThrow("Changed"), copy.ConcurrencyToken);
        project.DescribeBoundary(copy.Id, BoundaryDescription.CreateOrThrow("Changed"), copy.ConcurrencyToken);
        project.SetBoundarySource(copy.Id, documentId: null, copy.ConcurrencyToken);
        project.ChangeBoundaryType(copy.Id, BoundaryType.Exclusion);
        project.RemoveBoundary(copy.Id);

        // Assert: the same version, so an edit of another member is not refused
        Assert.Equal(before, Values());
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");

        object Values() => (original.Id, original.Type, original.Position, original.Text, original.Description, original.SourceDocumentId, original.ConcurrencyToken);
    }

    [Fact]
    public void The_copy_may_fill_the_project_and_one_more_changes_nothing()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        BoundarySamples.FillUpTo(project, BoundaryType.Exclusion, total: BoundaryList.MaxBoundaries - 1);
        var original = BoundarySamples.Find(project, "C1");

        // Act
        project.DuplicateBoundary(original.Id);
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.DuplicateBoundary(original.Id));

        // Assert
        Assert.Equal(BoundaryList.LimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        Assert.Equal(["C1", "C1", "C2", "C3"], BoundarySamples.Texts(project, BoundaryType.Constraint));
        BoundarySamples.AssertPositionsWithoutGaps(project);
    }

    [Fact]
    public void An_unknown_boundary_is_not_found()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.DuplicateBoundary(Guid.CreateVersion7()));
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }
}

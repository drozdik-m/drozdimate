using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Tests.Projects.Documents;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class SetBoundarySourceTests
{
    [Fact]
    public void A_source_is_set_replaced_and_removed()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.Find(project, "A2");

        // Act & Assert
        BoundarySamples.SetSource(project, "A2", "Brief");
        Assert.Equal(BoundarySamples.Document(project, "Brief").Id, boundary.SourceDocumentId);

        BoundarySamples.SetSource(project, "A2", "Glossary");
        Assert.Equal(BoundarySamples.Document(project, "Glossary").Id, boundary.SourceDocumentId);

        project.SetBoundarySource(boundary.Id, documentId: null, boundary.ConcurrencyToken);
        Assert.Null(boundary.SourceDocumentId);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void The_versions_of_the_boundary_and_of_the_list_change()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var version = BoundarySamples.Find(project, "C1").ConcurrencyToken;
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;

        // Act
        var boundary = BoundarySamples.SetSource(project, "C1", "Brief");

        // Assert
        Assert.NotEqual(version, boundary.ConcurrencyToken);
        Assert.NotEqual(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
    }

    [Fact]
    public void An_outdated_document_can_be_a_source()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var brief = BoundarySamples.Document(project, "Brief");
        project.MarkDocument(brief.Id, ProjectDocumentState.Outdated, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Act
        var boundary = BoundarySamples.SetSource(project, "C1", "Brief");

        // Assert
        Assert.Equal(brief.Id, boundary.SourceDocumentId);
    }

    [Fact]
    public void A_document_the_project_does_not_have_is_refused()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.SetSource(project, "C1", "Brief");
        var (source, version) = (boundary.SourceDocumentId, boundary.ConcurrencyToken);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.SetBoundarySource(boundary.Id, Guid.CreateVersion7(), version));

        // Assert
        Assert.Equal(BoundaryList.SourceNotFoundErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey(nameof(ProjectBoundary.SourceDocumentId)));
        Assert.Equal((source, version), (boundary.SourceDocumentId, boundary.ConcurrencyToken));
    }

    [Fact]
    public void An_old_version_is_refused()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var staleVersion = BoundarySamples.Find(project, "C1").ConcurrencyToken;
        var boundary = BoundarySamples.SetSource(project, "C1", "Brief");

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.SetBoundarySource(boundary.Id, documentId: null, staleVersion));

        // Assert
        Assert.Equal(BoundaryList.BoundaryChangedErrorCode, exception.Code?.Key);
        Assert.NotNull(boundary.SourceDocumentId);
    }

    [Fact]
    public void An_unknown_boundary_is_not_found()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.SetBoundarySource(Guid.CreateVersion7(), documentId: null, Guid.CreateVersion7()));
    }
}

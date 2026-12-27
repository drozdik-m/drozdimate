using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class MarkDocumentTests
{
    [Fact]
    public void Marking_as_outdated_keeps_the_place_and_every_version_and_records_the_change()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Requirements v1", "Requirements v2");
        var document = DocumentSamples.Find(project, "Requirements v1");
        var (version, listVersion, projectVersion) = (document.ConcurrencyToken, project.DocumentsConcurrencyToken, project.ConcurrencyToken);

        // Act
        var marked = project.MarkDocument(document.Id, ProjectDocumentState.Outdated, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Assert
        Assert.Same(document, marked);
        Assert.Equal(ProjectDocumentState.Outdated, document.State);
        Assert.Equal(DocumentChange.Create(DocumentSamples.ChangedAt, DocumentSamples.Editor), document.LastChange);
        Assert.Equal(1, document.Position);
        Assert.Equal(version, document.ConcurrencyToken);
        Assert.Equal(listVersion, project.DocumentsConcurrencyToken);
        Assert.Equal(projectVersion, project.ConcurrencyToken);
    }

    [Fact]
    public void An_outdated_document_can_become_current_again()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Requirements");
        var document = DocumentSamples.Find(project, "Requirements");
        project.MarkDocument(document.Id, ProjectDocumentState.Outdated, DocumentSamples.Author, DocumentSamples.AddedAt);

        // Act
        project.MarkDocument(document.Id, ProjectDocumentState.Current, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Assert
        Assert.Equal(ProjectDocumentState.Current, document.State);
        Assert.Equal(DocumentSamples.Editor, document.LastChange.UserId);
    }

    [Fact]
    public void The_state_it_already_has_changes_nothing()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Requirements");
        var document = DocumentSamples.Find(project, "Requirements");
        var lastChange = document.LastChange;

        // Act
        project.MarkDocument(document.Id, ProjectDocumentState.Current, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Assert
        Assert.Equal(ProjectDocumentState.Current, document.State);
        Assert.Equal(lastChange, document.LastChange);
    }

    [Fact]
    public void An_unknown_document_is_not_found()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Requirements");

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(
            () => project.MarkDocument(Guid.CreateVersion7(), ProjectDocumentState.Outdated, DocumentSamples.Author, DocumentSamples.AddedAt));
    }
}

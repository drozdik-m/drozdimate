using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class RemoveDocumentTests
{
    [Theory]
    [InlineData("A", new[] { "B", "C", "D" })]
    [InlineData("B", new[] { "A", "C", "D" })]
    [InlineData("D", new[] { "A", "B", "C" })]
    public void The_gap_closes_and_the_list_version_changes(string name, string[] expected)
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A", "B", "C", "D");
        var document = DocumentSamples.Find(project, name);
        var (listVersion, projectVersion) = (project.DocumentsConcurrencyToken, project.ConcurrencyToken);

        // Act
        project.RemoveDocument(document.Id, document.ConcurrencyToken);

        // Assert
        Assert.Equal(expected, DocumentSamples.Names(project));
        DocumentSamples.AssertPositionsWithoutGaps(project);
        Assert.NotEqual(listVersion, project.DocumentsConcurrencyToken);
        Assert.Equal(projectVersion, project.ConcurrencyToken);
    }

    [Fact]
    public void The_only_document_can_be_removed()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief");
        var brief = DocumentSamples.Find(project, "Brief");

        // Act
        project.RemoveDocument(brief.Id, brief.ConcurrencyToken);

        // Assert
        Assert.Empty(DocumentSamples.DocumentsOf(project));
    }

    [Fact]
    public void A_version_older_than_the_texts_is_refused()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief");
        var brief = DocumentSamples.Find(project, "Brief");
        var staleVersion = brief.ConcurrencyToken;
        project.UpdateDocument(brief.Id, DocumentSamples.Definition("Brief", content: "New"), staleVersion, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.RemoveDocument(brief.Id, staleVersion));

        // Assert
        Assert.Equal(Project.DocumentChangedErrorCode, exception.Code?.Key);
        Assert.Single(DocumentSamples.DocumentsOf(project));
    }

    [Fact]
    public void A_mark_or_a_move_in_between_does_not_refuse_it()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief", "Glossary");
        var brief = DocumentSamples.Find(project, "Brief");
        var version = brief.ConcurrencyToken;
        project.MarkDocument(brief.Id, ProjectDocumentState.Outdated, DocumentSamples.Editor, DocumentSamples.ChangedAt);
        project.MoveDocument(brief.Id, 2, project.DocumentsConcurrencyToken);

        // Act
        project.RemoveDocument(brief.Id, version);

        // Assert
        Assert.Equal(["Glossary"], DocumentSamples.Names(project));
    }

    [Fact]
    public void An_unknown_document_is_not_found()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief");

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.RemoveDocument(Guid.CreateVersion7(), Guid.CreateVersion7()));
    }
}

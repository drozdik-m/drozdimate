using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Documents;

namespace Drozdimate.Domain.Tests.Projects.Documents;

/// <summary>
/// A project loaded without its documents, or without a content, refuses the work instead of treating what is missing as empty.
/// </summary>
public class DocumentsLoadingTests
{
    /// <summary>
    /// Gets every method of <see cref="Project"/> that needs the documents.
    /// </summary>
    public static TheoryData<string> Methods =>
    [
        nameof(Project.AddDocument),
        nameof(Project.UpdateDocument),
        nameof(Project.MarkDocument),
        nameof(Project.MoveDocument),
        nameof(Project.RemoveDocument),
        nameof(Project.ComposeContext),
    ];

    [Theory]
    [MemberData(nameof(Methods))]
    public void Without_the_documents_the_method_throws(string method)
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A", "B");
        var document = DocumentSamples.Find(project, "A");
        DocumentSamples.ForgetDocuments(project);

        // Act
        Action act = method switch
        {
            nameof(Project.AddDocument) => () => project.AddDocument(DocumentSamples.Definition("C"), DocumentSamples.Author, DocumentSamples.AddedAt),
            nameof(Project.UpdateDocument) => () => project.UpdateDocument(document.Id, DocumentSamples.Definition("A"), document.ConcurrencyToken, DocumentSamples.Author, DocumentSamples.AddedAt),
            nameof(Project.MarkDocument) => () => project.MarkDocument(document.Id, ProjectDocumentState.Outdated, DocumentSamples.Author, DocumentSamples.AddedAt),
            nameof(Project.MoveDocument) => () => project.MoveDocument(document.Id, 2, project.DocumentsConcurrencyToken),
            nameof(Project.RemoveDocument) => () => project.RemoveDocument(document.Id, document.ConcurrencyToken),
            _ => () => project.ComposeContext(),
        };

        // Assert
        Assert.Null(project.Documents);
        Assert.Throws<InvalidOperationException>(act);
    }

    [Fact]
    public void Texts_cannot_be_saved_without_the_content_and_nothing_changes()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A");
        var document = DocumentSamples.Find(project, "A");
        DocumentSamples.ForgetContent(document);

        // Act
        Action act = () => project.UpdateDocument(document.Id, DocumentSamples.Definition("B"), document.ConcurrencyToken, DocumentSamples.Author, DocumentSamples.AddedAt);

        // Assert
        Assert.Throws<InvalidOperationException>(act);
        Assert.Equal("A", document.Name.Value);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void The_context_needs_every_content(bool isOutdated)
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A", "B");
        var document = DocumentSamples.Find(project, "A");
        if (isOutdated)
        {
            project.MarkDocument(document.Id, ProjectDocumentState.Outdated, DocumentSamples.Author, DocumentSamples.AddedAt);
        }

        DocumentSamples.ForgetContent(document);

        // Act & Assert
        Assert.Throws<InvalidOperationException>(project.ComposeContext);
    }

    [Fact]
    public void Marking_moving_and_removing_work_without_contents()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A", "B");
        var document = DocumentSamples.Find(project, "A");
        DocumentSamples.ForgetContent(document);

        // Act
        project.MarkDocument(document.Id, ProjectDocumentState.Outdated, DocumentSamples.Author, DocumentSamples.AddedAt);
        project.MoveDocument(document.Id, 2, project.DocumentsConcurrencyToken);
        project.RemoveDocument(document.Id, document.ConcurrencyToken);

        // Assert
        Assert.Equal(["B"], DocumentSamples.Names(project));
    }
}

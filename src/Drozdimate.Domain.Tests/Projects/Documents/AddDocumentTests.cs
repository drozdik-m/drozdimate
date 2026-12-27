using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class AddDocumentTests
{
    [Fact]
    public void A_new_project_has_no_documents()
    {
        // Act
        var project = DocumentSamples.ProjectWith();

        // Assert
        Assert.Empty(DocumentSamples.DocumentsOf(project));
        Assert.NotEqual(Guid.Empty, project.DocumentsConcurrencyToken);
    }

    [Fact]
    public void The_document_is_current_last_in_the_order_and_knows_who_added_it()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief");
        var (listVersion, projectVersion) = (project.DocumentsConcurrencyToken, project.ConcurrencyToken);
        var definition = DocumentSamples.Definition(" Requirements ", "Agreed with **customer care**.", " E-mail, 12 March ", "# Requirements\n\n1. Fast\n");

        // Act
        var document = project.AddDocument(definition, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Assert
        Assert.Equal("Requirements", document.Name.Value);
        Assert.Equal("Agreed with **customer care**.", document.ShortDescription.Value);
        Assert.Equal("E-mail, 12 March", document.Origin.Value);
        Assert.Equal("# Requirements\n\n1. Fast\n", document.Content?.Text.Value);
        Assert.Equal(ProjectDocumentState.Current, document.State);
        Assert.Equal(DocumentChange.Create(DocumentSamples.ChangedAt, DocumentSamples.Editor), document.LastChange);
        Assert.Equal(7, document.Id.Version);
        Assert.NotEqual(Guid.Empty, document.ConcurrencyToken);
        Assert.Equal(2, document.Position);
        Assert.Equal(["Brief", "Requirements"], DocumentSamples.Names(project));
        Assert.NotEqual(listVersion, project.DocumentsConcurrencyToken);
        Assert.Equal(projectVersion, project.ConcurrencyToken);
    }

    [Fact]
    public void The_last_document_up_to_the_limit_is_accepted_and_one_more_refused()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith([.. Enumerable.Range(1, Project.MaxDocuments - 1).Select(e => $"Document {e}")]);

        // Act
        project.AddDocument(DocumentSamples.Definition("Last"), DocumentSamples.Author, DocumentSamples.AddedAt);
        var listVersion = project.DocumentsConcurrencyToken;
        var exception = Assert.Throws<BusinessRuleValidationException>(
            () => project.AddDocument(DocumentSamples.Definition("One too many"), DocumentSamples.Author, DocumentSamples.AddedAt));

        // Assert
        Assert.Equal(50, Project.MaxDocuments);
        Assert.Equal(Project.DocumentLimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal(Project.MaxDocuments, DocumentSamples.DocumentsOf(project).Count);
        Assert.Equal(listVersion, project.DocumentsConcurrencyToken);
    }

    [Theory]
    [InlineData("brief")]
    [InlineData("  BRIEF ")]
    [InlineData("Ｂｒｉｅｆ")]
    public void A_name_taken_in_any_case_or_width_is_refused(string name)
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief");
        var listVersion = project.DocumentsConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(
            () => project.AddDocument(DocumentSamples.Definition(name), DocumentSamples.Author, DocumentSamples.AddedAt));

        // Assert
        Assert.Equal(Project.DocumentNameTakenErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey(nameof(ProjectDocument.Name)));
        Assert.Single(DocumentSamples.DocumentsOf(project));
        Assert.Equal(listVersion, project.DocumentsConcurrencyToken);
    }

    [Fact]
    public void The_name_of_an_outdated_document_is_taken_too()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief");
        project.MarkDocument(DocumentSamples.Find(project, "Brief").Id, ProjectDocumentState.Outdated, DocumentSamples.Author, DocumentSamples.AddedAt);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(
            () => project.AddDocument(DocumentSamples.Definition("Brief"), DocumentSamples.Author, DocumentSamples.AddedAt));

        // Assert
        Assert.Equal(Project.DocumentNameTakenErrorCode, exception.Code?.Key);
    }

    [Fact]
    public void A_name_that_differs_only_in_accents_is_accepted()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Zadani");

        // Act
        project.AddDocument(DocumentSamples.Definition("Zadání"), DocumentSamples.Author, DocumentSamples.AddedAt);

        // Assert
        Assert.Equal(["Zadani", "Zadání"], DocumentSamples.Names(project));
    }
}

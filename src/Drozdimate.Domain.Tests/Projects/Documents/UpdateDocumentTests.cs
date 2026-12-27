using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class UpdateDocumentTests
{
    [Fact]
    public void The_four_texts_are_replaced_with_a_new_version_and_last_change()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief", "Glossary");
        var (brief, glossary) = (DocumentSamples.Find(project, "Brief"), DocumentSamples.Find(project, "Glossary"));
        var (version, otherVersion, listVersion, projectVersion) = (brief.ConcurrencyToken, glossary.ConcurrencyToken, project.DocumentsConcurrencyToken, project.ConcurrencyToken);

        // Act
        var updated = project.UpdateDocument(brief.Id, DocumentSamples.Definition("Client brief", "Short.", "Meeting", "Long."), version, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Assert
        Assert.Same(brief, updated);
        Assert.Equal("Client brief", brief.Name.Value);
        Assert.Equal("Short.", brief.ShortDescription.Value);
        Assert.Equal("Meeting", brief.Origin.Value);
        Assert.Equal("Long.", brief.Content?.Text.Value);
        Assert.Equal(DocumentChange.Create(DocumentSamples.ChangedAt, DocumentSamples.Editor), brief.LastChange);
        Assert.NotEqual(version, brief.ConcurrencyToken);
        Assert.Equal(1, brief.Position);
        Assert.Equal(otherVersion, glossary.ConcurrencyToken);
        Assert.Equal(listVersion, project.DocumentsConcurrencyToken);
        Assert.Equal(projectVersion, project.ConcurrencyToken);
    }

    [Fact]
    public void Saving_the_same_texts_counts_as_a_save()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief");
        var brief = DocumentSamples.Find(project, "Brief");
        var version = brief.ConcurrencyToken;

        // Act
        project.UpdateDocument(brief.Id, DocumentSamples.Definition("Brief"), version, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Assert
        Assert.NotEqual(version, brief.ConcurrencyToken);
        Assert.Equal(DocumentSamples.Editor, brief.LastChange.UserId);
    }

    [Fact]
    public void The_letter_case_of_its_own_name_can_change()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("brief");
        var brief = DocumentSamples.Find(project, "brief");

        // Act
        project.UpdateDocument(brief.Id, DocumentSamples.Definition("Brief"), brief.ConcurrencyToken, DocumentSamples.Author, DocumentSamples.ChangedAt);

        // Assert
        Assert.Equal("Brief", brief.Name.Value);
    }

    [Fact]
    public void The_name_of_another_document_is_refused_and_nothing_changes()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief", "Glossary");
        var glossary = DocumentSamples.Find(project, "Glossary");
        var (version, lastChange) = (glossary.ConcurrencyToken, glossary.LastChange);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(
            () => project.UpdateDocument(glossary.Id, DocumentSamples.Definition("BRIEF", content: "New"), version, DocumentSamples.Editor, DocumentSamples.ChangedAt));

        // Assert
        Assert.Equal(Project.DocumentNameTakenErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey(nameof(ProjectDocument.Name)));
        Assert.Equal("Glossary", glossary.Name.Value);
        Assert.Equal(string.Empty, glossary.Content?.Text.Value);
        Assert.Equal(version, glossary.ConcurrencyToken);
        Assert.Equal(lastChange, glossary.LastChange);
    }

    [Fact]
    public void A_save_based_on_older_texts_is_refused_before_its_name_is_checked()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief", "Glossary");
        var brief = DocumentSamples.Find(project, "Brief");
        var staleVersion = brief.ConcurrencyToken;
        project.UpdateDocument(brief.Id, DocumentSamples.Definition("Brief", content: "Theirs"), staleVersion, DocumentSamples.Author, DocumentSamples.AddedAt);

        // Act: the name is taken too, but a member with old texts has to see the newer ones first
        var exception = Assert.Throws<BusinessConflictException>(
            () => project.UpdateDocument(brief.Id, DocumentSamples.Definition("Glossary", content: "Mine"), staleVersion, DocumentSamples.Editor, DocumentSamples.ChangedAt));

        // Assert
        Assert.Equal(Project.DocumentChangedErrorCode, exception.Code?.Key);
        Assert.Equal("Theirs", brief.Content?.Text.Value);
    }

    [Fact]
    public void A_mark_or_a_move_in_between_does_not_refuse_the_save_and_is_kept()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief", "Glossary");
        var brief = DocumentSamples.Find(project, "Brief");
        var version = brief.ConcurrencyToken;
        project.MarkDocument(brief.Id, ProjectDocumentState.Outdated, DocumentSamples.Author, DocumentSamples.AddedAt);
        project.MoveDocument(brief.Id, 2, project.DocumentsConcurrencyToken);

        // Act
        project.UpdateDocument(brief.Id, DocumentSamples.Definition("Brief", content: "Mine"), version, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Assert
        Assert.Equal("Mine", brief.Content?.Text.Value);
        Assert.Equal(ProjectDocumentState.Outdated, brief.State);
        Assert.Equal(2, brief.Position);
    }

    [Fact]
    public void An_unknown_document_is_not_found()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("Brief");

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(
            () => project.UpdateDocument(Guid.CreateVersion7(), DocumentSamples.Definition("Brief"), Guid.CreateVersion7(), DocumentSamples.Author, DocumentSamples.AddedAt));
    }
}

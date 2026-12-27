using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Tests.Projects.Boundaries;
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

    [Fact]
    public void Boundaries_of_every_type_lose_the_removed_source_and_nothing_else()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        foreach (var text in new[] { "C1", "A2", "E3" })
        {
            BoundarySamples.SetSource(project, text, "Brief");
        }

        var other = BoundarySamples.SetSource(project, "C2", "Glossary");
        var versions = BoundarySamples.ListOf(project).Boundaries.Select(e => e.ConcurrencyToken).ToList();
        var brief = DocumentSamples.Find(project, "Brief");

        // Act
        project.RemoveDocument(brief.Id, brief.ConcurrencyToken);

        // Assert: the versions stay, so another member's edit of a boundary is not refused
        Assert.Equal([other], BoundarySamples.ListOf(project).Boundaries.Where(e => e.SourceDocumentId is not null));
        Assert.Equal(versions, BoundarySamples.ListOf(project).Boundaries.Select(e => e.ConcurrencyToken));
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void The_version_of_the_boundary_list_changes_also_when_no_boundary_has_the_source()
    {
        // Arrange
        var project = BoundarySamples.EmptyProject();
        BoundarySamples.Add(project, BoundaryType.Constraint, "C1");
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;
        var brief = DocumentSamples.Find(project, "Brief");

        // Act
        project.RemoveDocument(brief.Id, brief.ConcurrencyToken);

        // Assert: a source chosen at the same moment then loses the race instead of pointing to a deleted document
        Assert.NotEqual(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
    }
}

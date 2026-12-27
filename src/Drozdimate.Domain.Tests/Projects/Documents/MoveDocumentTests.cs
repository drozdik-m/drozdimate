using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Documents;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class MoveDocumentTests
{
    [Theory]
    [InlineData("D", 1, new[] { "D", "A", "B", "C" })]
    [InlineData("C", 2, new[] { "A", "C", "B", "D" })]
    [InlineData("A", 4, new[] { "B", "C", "D", "A" })]
    [InlineData("B", 3, new[] { "A", "C", "B", "D" })]
    public void The_others_shift_and_only_the_list_version_changes(string name, int position, string[] expected)
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A", "B", "C", "D");
        var before = DocumentSamples.DocumentsOf(project).ToDictionary(e => e.Id, e => (e.ConcurrencyToken, e.LastChange));
        var (listVersion, projectVersion) = (project.DocumentsConcurrencyToken, project.ConcurrencyToken);

        // Act
        project.MoveDocument(DocumentSamples.Find(project, name).Id, position, listVersion);

        // Assert
        Assert.Equal(expected, DocumentSamples.Names(project));
        DocumentSamples.AssertPositionsWithoutGaps(project);
        Assert.NotEqual(listVersion, project.DocumentsConcurrencyToken);
        Assert.Equal(projectVersion, project.ConcurrencyToken);
        Assert.All(DocumentSamples.DocumentsOf(project), e => Assert.Equal(before[e.Id], (e.ConcurrencyToken, e.LastChange)));
    }

    [Fact]
    public void The_place_it_already_has_changes_nothing()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A", "B");
        var listVersion = project.DocumentsConcurrencyToken;

        // Act
        project.MoveDocument(DocumentSamples.Find(project, "B").Id, 2, listVersion);

        // Assert
        Assert.Equal(["A", "B"], DocumentSamples.Names(project));
        Assert.Equal(listVersion, project.DocumentsConcurrencyToken);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(0)]
    [InlineData(3)]
    public void A_place_outside_the_list_is_refused(int position)
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A", "B");

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(
            () => project.MoveDocument(DocumentSamples.Find(project, "A").Id, position, project.DocumentsConcurrencyToken));

        // Assert
        Assert.Equal(Project.DocumentPositionOutOfRangeErrorCode, exception.Code?.Key);
        Assert.True(exception.DetailsDictionary.ContainsKey(nameof(ProjectDocument.Position)));
        Assert.Equal(["A", "B"], DocumentSamples.Names(project));
    }

    [Theory]
    [InlineData("add")]
    [InlineData("remove")]
    [InlineData("move")]
    public void A_list_from_before_an_add_a_removal_or_a_move_is_refused(string change)
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A", "B", "C");
        var staleVersion = project.DocumentsConcurrencyToken;
        var (a, c) = (DocumentSamples.Find(project, "A"), DocumentSamples.Find(project, "C"));
        Action act = change switch
        {
            "add" => () => project.AddDocument(DocumentSamples.Definition("D"), DocumentSamples.Editor, DocumentSamples.ChangedAt),
            "remove" => () => project.RemoveDocument(c.Id, c.ConcurrencyToken),
            _ => () => project.MoveDocument(c.Id, 1, staleVersion),
        };
        act();
        var names = DocumentSamples.Names(project).ToList();

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.MoveDocument(a.Id, 2, staleVersion));

        // Assert
        Assert.Equal(Project.DocumentsChangedErrorCode, exception.Code?.Key);
        Assert.Equal(names, DocumentSamples.Names(project));
    }

    [Fact]
    public void Saved_texts_and_marks_do_not_make_the_list_older()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A", "B");
        var listVersion = project.DocumentsConcurrencyToken;
        var a = DocumentSamples.Find(project, "A");
        project.UpdateDocument(a.Id, DocumentSamples.Definition("A", content: "New"), a.ConcurrencyToken, DocumentSamples.Editor, DocumentSamples.ChangedAt);
        project.MarkDocument(a.Id, ProjectDocumentState.Outdated, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Act
        project.MoveDocument(a.Id, 2, listVersion);

        // Assert
        Assert.Equal(["B", "A"], DocumentSamples.Names(project));
    }

    [Fact]
    public void An_unknown_document_is_not_found()
    {
        // Arrange
        var project = DocumentSamples.ProjectWith("A");

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.MoveDocument(Guid.CreateVersion7(), 1, project.DocumentsConcurrencyToken));
    }
}

using Drozdimate.Domain.Projects.Documents;

namespace Drozdimate.Domain.Tests.Projects.Documents;

public class ProjectDocumentStateTests
{
    [Fact]
    public void The_stored_names_are_those_the_database_allows()
    {
        // Act
        var names = ProjectDocumentState.GetAll().Select(e => e.Name.Key);

        // Assert
        Assert.Equal(["current", "outdated"], names.Order());
    }

    [Fact]
    public void The_two_states_differ()
    {
        // Act & Assert
        Assert.True(ProjectDocumentState.Current != ProjectDocumentState.Outdated);
    }
}

using Drozdimate.Domain.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class RenameWorkItemTests
{
    [Fact]
    public void The_name_is_stored_with_a_new_item_version_and_the_same_structure_version()
    {
        // Arrange
        var tree = new WorkItemTree("A", "B");
        var (item, other) = (tree["A"], tree["B"]);
        var (version, otherVersion, structureVersion) = (item.ConcurrencyToken, other.ConcurrencyToken, tree.Breakdown.ConcurrencyToken);

        // Act
        var changed = tree.Project.RenameWorkItem(item.Id, WorkItemTree.Name("Changed"), version);

        // Assert
        Assert.Same(item, changed);
        Assert.Equal("Changed", item.Name.Value);
        Assert.NotEqual(version, item.ConcurrencyToken);
        Assert.Equal(otherVersion, other.ConcurrencyToken);
        Assert.Equal(structureVersion, tree.Breakdown.ConcurrencyToken);
    }

    [Fact]
    public void An_outdated_version_is_refused_and_nothing_changes()
    {
        // Arrange
        var tree = new WorkItemTree("A");
        var item = tree["A"];
        var outdated = item.ConcurrencyToken;
        tree.Project.RenameWorkItem(item.Id, WorkItemTree.Name("First"), outdated);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => tree.Project.RenameWorkItem(item.Id, WorkItemTree.Name("Second"), outdated));

        // Assert
        Assert.Equal(WorkBreakdown.ItemChangedErrorCode, exception.Code?.Key);
        Assert.Equal("First", item.Name.Value);
    }

    [Fact]
    public void An_unknown_item_is_not_found()
    {
        // Arrange
        var tree = new WorkItemTree("A");

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.RenameWorkItem(Guid.CreateVersion7(), WorkItemTree.Name("B"), Guid.CreateVersion7()));
    }
}

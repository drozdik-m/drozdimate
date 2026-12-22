using Drozdimate.Domain.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class DescribeWorkItemTests
{
    [Fact]
    public void The_description_is_stored_with_a_new_item_version_and_the_same_structure_version()
    {
        // Arrange
        var tree = new WorkItemTree("A", "B");
        var (item, other) = (tree["A"], tree["B"]);
        var (version, otherVersion, structureVersion) = (item.ConcurrencyToken, other.ConcurrencyToken, tree.Breakdown.ConcurrencyToken);

        // Act
        var changed = tree.Project.DescribeWorkItem(item.Id, WorkItemTree.Text("Changed"), version);

        // Assert
        Assert.Same(item, changed);
        Assert.Equal("Changed", item.Description.Value);
        Assert.NotEqual(version, item.ConcurrencyToken);
        Assert.Equal(otherVersion, other.ConcurrencyToken);
        Assert.Equal(structureVersion, tree.Breakdown.ConcurrencyToken);
    }

    [Fact]
    public void An_empty_text_clears_the_description()
    {
        // Arrange
        var tree = new WorkItemTree("A");
        var item = tree["A"];
        tree.Project.DescribeWorkItem(item.Id, WorkItemTree.Text("Two fields."), item.ConcurrencyToken);

        // Act
        tree.Project.DescribeWorkItem(item.Id, WorkItemDescription.Empty, item.ConcurrencyToken);

        // Assert
        Assert.Equal(string.Empty, item.Description.Value);
    }

    [Fact]
    public void An_outdated_version_is_refused_and_nothing_changes()
    {
        // Arrange
        var tree = new WorkItemTree("A");
        var item = tree["A"];
        var outdated = item.ConcurrencyToken;
        tree.Project.DescribeWorkItem(item.Id, WorkItemTree.Text("First"), outdated);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => tree.Project.DescribeWorkItem(item.Id, WorkItemTree.Text("Second"), outdated));

        // Assert
        Assert.Equal(WorkBreakdown.ItemChangedErrorCode, exception.Code?.Key);
        Assert.Equal("First", item.Description.Value);
    }

    [Fact]
    public void An_unknown_item_is_not_found()
    {
        // Arrange
        var tree = new WorkItemTree("A");

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => tree.Project.DescribeWorkItem(Guid.CreateVersion7(), WorkItemTree.Text("B"), Guid.CreateVersion7()));
    }
}

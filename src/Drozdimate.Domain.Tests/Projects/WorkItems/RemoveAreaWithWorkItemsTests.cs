using Drozdimate.Domain.Projects;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

/// <summary>
/// Deleting an area deletes its work items, but never more than the person agreed to.
/// </summary>
public class RemoveAreaWithWorkItemsTests
{
    [Theory]
    [InlineData(3)]
    [InlineData(4)]
    public void The_items_on_all_levels_go_with_the_area(int expectedCount)
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "  A1a");
        tree.AddAll(tree.Build, "B", " B1");
        var area = tree.Project.Areas.First();
        var (areasVersion, structureVersion) = (tree.Project.AreasConcurrencyToken, tree.Breakdown.ConcurrencyToken);

        // Act
        tree.Project.RemoveArea(area.Id, area.ConcurrencyToken, expectedCount);

        // Assert
        Assert.Equal(["Build"], tree.Project.Areas.Select(e => e.Name.Value));
        Assert.Equal(["B", "B1"], tree.Breakdown.Items.Select(e => e.Name.Value));
        Assert.NotEqual(areasVersion, tree.Project.AreasConcurrencyToken);
        Assert.NotEqual(structureVersion, tree.Breakdown.ConcurrencyToken);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(2)]
    public void More_items_than_expected_refuse_the_deletion(int expectedCount)
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", "  A1a");
        var area = tree.Project.Areas.First();

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => tree.Project.RemoveArea(area.Id, area.ConcurrencyToken, expectedCount));

        // Assert
        Assert.Equal(Project.AreaWorkItemsChangedErrorCode, exception.Code?.Key);
        Assert.Equal(2, tree.Project.Areas.Count());
        tree.AssertDesign("A", " A1", "  A1a");
    }

    [Fact]
    public void The_refusal_names_the_number_of_items_with_separators()
    {
        // Arrange
        var tree = new WorkItemTree();
        tree.FillUpTo(1_000);
        var area = tree.Project.Areas.Last();

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => tree.Project.RemoveArea(area.Id, area.ConcurrencyToken, expectedWorkItemCount: 0));

        // Assert
        Assert.Equal("The area now has 1,000 work items.", exception.Message);
    }

    [Fact]
    public void Deleting_an_area_without_items_changes_the_structure_version_too()
    {
        // Arrange
        var tree = new WorkItemTree();
        var area = tree.Project.Areas.First();
        var version = tree.Breakdown.ConcurrencyToken;

        // Act
        tree.Project.RemoveArea(area.Id, area.ConcurrencyToken, expectedWorkItemCount: 0);

        // Assert
        Assert.NotEqual(version, tree.Breakdown.ConcurrencyToken);
    }
}

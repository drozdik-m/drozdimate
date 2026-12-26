using Drozdimate.Domain.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

public class RemoveWorkItemTests
{
    [Fact]
    public void The_subtree_goes_the_gap_closes_and_the_copy_is_complete()
    {
        // Arrange
        var tree = new WorkItemTree("A", "B", " B1", "  B1a", " B2", "C");
        tree.Project.DescribeWorkItem(tree["B1a"].Id, WorkItemTree.Text("Details."), tree["B1a"].ConcurrencyToken);
        var ids = tree.Breakdown.Items.ToDictionary(e => e.Name.Value, e => e.Id);
        var version = tree.Breakdown.ConcurrencyToken;

        // Act
        var deleted = tree.Project.RemoveWorkItem(ids["B"]);

        // Assert
        tree.AssertDesign("A", "C");
        Assert.NotEqual(version, tree.Breakdown.ConcurrencyToken);
        Assert.Equal((tree.Design, null), (deleted.AreaId, deleted.ParentWorkItemId));
        Assert.Equal([ids["A"]], deleted.PreviousSiblingIds);
        Assert.Equal(
            [
                (ids["B"], null, "B", string.Empty),
                (ids["B1"], ids["B"], "B1", string.Empty),
                (ids["B1a"], ids["B1"], "B1a", "Details."),
                (ids["B2"], ids["B"], "B2", string.Empty),
            ],
            deleted.Items.Select(e => (e.Id, e.ParentWorkItemId, e.Name.Value, e.Description.Value)));
    }

    [Fact]
    public void The_copy_names_the_parent_and_the_earlier_siblings_nearest_first()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", " A2", " A3", " A4");
        var expected = new[] { tree["A2"].Id, tree["A1"].Id };

        // Act
        var deleted = tree.Project.RemoveWorkItem(tree["A3"].Id);

        // Assert
        Assert.Equal(tree["A"].Id, deleted.ParentWorkItemId);
        Assert.Equal(expected, deleted.PreviousSiblingIds);
        tree.AssertDesign("A", " A1", " A2", " A4");
    }

    [Fact]
    public void The_copy_has_every_content_property_of_an_item()
    {
        // Arrange: the copy keeps the area once for all items and the order as the order of the list; a restored item gets new versions
        string[] keptElsewhere =
        [
            nameof(ProjectWorkItem.AreaId),
            nameof(ProjectWorkItem.Position),
            nameof(ProjectWorkItem.ConcurrencyToken),
            nameof(ProjectWorkItem.EstimateConcurrencyToken),
        ];

        // Act
        var content = typeof(ProjectWorkItem).GetProperties().Select(e => e.Name).Except(keptElsewhere);
        var copied = typeof(DeletedWorkItem).GetProperties().Select(e => e.Name);

        // Assert
        Assert.Equal(content.Order(), copied.Order());
    }

    [Fact]
    public void An_unknown_item_is_not_found()
    {
        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => new WorkItemTree("A").Project.RemoveWorkItem(Guid.CreateVersion7()));
    }

    [Fact]
    public void The_copy_holds_every_estimate_also_a_kept_one()
    {
        // Arrange
        var tree = WorkItemTree.WithEstimates();

        // Act
        var deleted = tree.Project.RemoveWorkItem(tree["A"].Id);

        // Assert
        Assert.Equal([WorkItemTree.Estimate(10, 30, 20), WorkItemTree.Estimate(1, 6, 2), null], deleted.Items.Select(e => e.Estimate));
    }

    [Fact]
    public void Without_its_last_child_the_parent_can_change_its_own_estimate_again()
    {
        // Arrange
        var tree = WorkItemTree.WithEstimates();
        tree.Project.RemoveWorkItem(tree["A1"].Id);

        // Act
        tree.Project.RemoveWorkItem(tree["A2"].Id);
        var kept = tree["A"].Estimate;
        tree.SetEstimate("A", WorkItemTree.Estimate(1, 6, 2));

        // Assert
        Assert.Equal(WorkItemTree.Estimate(10, 30, 20), kept);
        Assert.Equal(WorkItemTree.Estimate(1, 6, 2), tree["A"].Estimate);
    }
}

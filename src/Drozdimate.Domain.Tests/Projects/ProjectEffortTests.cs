using System.Reflection;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects;

/// <summary>
/// The totals of a project and its areas. <see cref="EffortTotal"/> has the tests of the calculation itself.
/// </summary>
public class ProjectEffortTests
{
    [Fact]
    public void An_area_and_the_project_add_up_their_own_leaves()
    {
        // Arrange
        var tree = new WorkItemTree("A", " A1", " A2", "B");
        tree.AddAll(tree.Build, "C");
        tree.SetEstimate("A1", WorkItemTree.Estimate(1, 6, 2));
        tree.SetEstimate("B", WorkItemTree.Estimate(3, 3, 3));
        tree.SetEstimate("C", WorkItemTree.Estimate(4, 4, 4));

        // Act
        var (project, design, build) = (tree.Project.CalculateEffort(), tree.Project.CalculateAreaEffort(tree.Design), tree.Project.CalculateAreaEffort(tree.Build));

        // Assert
        Assert.Equal((4, 3, 9.5), (project.LeafCount, project.EstimatedLeafCount, project.Effort?.Expected));
        Assert.Equal((3, 2, 5.5), (design.LeafCount, design.EstimatedLeafCount, design.Effort?.Expected));
        Assert.Equal(new EffortTotal(1, 1, new EffortRange(4, 0, 4, 4)), build);
    }

    [Fact]
    public void The_nesting_of_the_same_leaves_makes_no_difference()
    {
        // Arrange
        var flat = new WorkItemTree("A", "B", "C", "D");
        var nested = new WorkItemTree("X", " Y", "  A", "  Z", "   B", " C", "D");
        foreach (var tree in new[] { flat, nested })
        {
            tree.SetEstimate("A", WorkItemTree.Estimate(1, 6, 2));
            tree.SetEstimate("B", WorkItemTree.Estimate(2, 5, 3));
            tree.SetEstimate("C", WorkItemTree.Estimate(4, 14, 6));
        }

        // Act & Assert
        Assert.Equal(flat.Project.CalculateEffort(), nested.Project.CalculateEffort());
    }

    [Fact]
    public void The_kept_estimate_of_a_branch_counts_only_once_it_is_a_leaf_again()
    {
        // Arrange
        var tree = new WorkItemTree("A");
        tree.SetEstimate("A", WorkItemTree.Estimate(20, 20, 20));
        var child = tree.Project.AddWorkItem(tree.Design, tree["A"].Id, WorkItemTree.Name("A1"));

        // Act
        var asBranch = tree.Project.CalculateEffort();
        tree.Project.RemoveWorkItem(child.Id);
        var asLeaf = tree.Project.CalculateEffort();

        // Assert
        Assert.Equal(new EffortTotal(1, 0, null), asBranch);
        Assert.Equal(new EffortTotal(1, 1, new EffortRange(20, 0, 20, 20)), asLeaf);
    }

    [Fact]
    public void An_area_without_items_has_no_effort()
    {
        // Arrange
        var tree = new WorkItemTree("A");

        // Act & Assert
        Assert.Equal(new EffortTotal(0, 0, null), tree.Project.CalculateAreaEffort(tree.Build));
    }

    [Fact]
    public void An_unknown_area_is_not_found()
    {
        // Arrange
        var project = new WorkItemTree("A").Project;

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.CalculateAreaEffort(Guid.CreateVersion7()));
    }

    [Fact]
    public void Without_the_breakdown_there_is_no_total_instead_of_an_empty_one()
    {
        // Arrange: EF leaves the property null when a query does not include the breakdown
        var tree = new WorkItemTree("A");
        var area = tree.Design;
        typeof(Project).GetProperty(nameof(Project.WorkBreakdown), BindingFlags.Public | BindingFlags.Instance)!.SetValue(tree.Project, null);

        // Act & Assert
        Assert.Throws<InvalidOperationException>(() => tree.Project.CalculateEffort());
        Assert.Throws<InvalidOperationException>(() => tree.Project.CalculateAreaEffort(area));
    }
}

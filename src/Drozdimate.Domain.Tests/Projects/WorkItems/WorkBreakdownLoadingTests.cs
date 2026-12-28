using System.Reflection;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

/// <summary>
/// A project loaded without its work breakdown refuses to work with items instead of treating the breakdown as empty.
/// </summary>
public class WorkBreakdownLoadingTests
{
    /// <summary>
    /// Gets every method of <see cref="Project"/> that needs the breakdown.
    /// </summary>
    public static TheoryData<string> Methods =>
    [
        nameof(Project.AddWorkItem),
        nameof(Project.RenameWorkItem),
        nameof(Project.DescribeWorkItem),
        nameof(Project.EstimateWorkItem),
        nameof(Project.MoveWorkItem),
        nameof(Project.DuplicateWorkItem),
        nameof(Project.RemoveWorkItem),
        nameof(Project.RestoreWorkItems),
        nameof(Project.RemoveArea),
    ];

    [Fact]
    public void A_new_project_has_an_empty_breakdown()
    {
        // Act
        var project = new WorkItemTree().Project;

        // Assert
        Assert.NotNull(project.WorkBreakdown);
        Assert.Empty(project.WorkBreakdown.Items);
        Assert.NotEqual(Guid.Empty, project.WorkBreakdown.Id);
        Assert.NotEqual(Guid.Empty, project.WorkBreakdown.ConcurrencyToken);
    }

    [Theory]
    [MemberData(nameof(Methods))]
    public void Without_the_breakdown_the_method_throws(string method)
    {
        // Arrange: EF leaves the property null when a query does not include the breakdown
        var tree = new WorkItemTree("A");
        var (project, area, item) = (tree.Project, tree.Project.Areas.First(), tree["A"]);
        typeof(Project).GetProperty(nameof(Project.WorkBreakdown), BindingFlags.Public | BindingFlags.Instance)!.SetValue(project, null);

        // Act
        Action act = method switch
        {
            nameof(Project.AddWorkItem) => () => project.AddWorkItem(area.Id, null, WorkItemTree.Name("B")),
            nameof(Project.RenameWorkItem) => () => project.RenameWorkItem(item.Id, WorkItemTree.Name("B"), item.ConcurrencyToken),
            nameof(Project.DescribeWorkItem) => () => project.DescribeWorkItem(item.Id, WorkItemDescription.Empty, item.ConcurrencyToken),
            nameof(Project.EstimateWorkItem) => () => project.EstimateWorkItem(item.Id, null, item.EstimateConcurrencyToken),
            nameof(Project.MoveWorkItem) => () => project.MoveWorkItem(item.Id, area.Id, null, null),
            nameof(Project.DuplicateWorkItem) => () => project.DuplicateWorkItem(item.Id),
            nameof(Project.RemoveWorkItem) => () => project.RemoveWorkItem(item.Id),
            nameof(Project.RestoreWorkItems) => () => project.RestoreWorkItems(new DeletedWorkItems(area.Id, null, [], [], [])),
            _ => () => project.RemoveArea(area.Id, area.ConcurrencyToken, expectedWorkItemCount: 1),
        };

        // Assert
        Assert.Throws<InvalidOperationException>(act);
    }
}

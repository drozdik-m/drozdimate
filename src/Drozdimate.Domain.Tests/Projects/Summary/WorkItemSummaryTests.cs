using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Summary;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using static Drozdimate.Domain.Tests.Projects.Summary.SummarySamples;

namespace Drozdimate.Domain.Tests.Projects.Summary;

/// <summary>
/// The list of all work items with their sums (specs/017-project-export/data-model.md).
/// </summary>
public class WorkItemSummaryTests
{
    [Fact]
    public void The_items_are_listed_by_area_and_from_top_to_bottom_with_their_levels()
    {
        // Arrange: added out of order, and an area without items
        var project = ProjectWith(40, 30, 30);
        AddItem(project, 3, "Last");
        var first = AddItem(project, 1, "First");
        var second = AddItem(project, 1, "Second");
        AddBelow(project, 1, second, "Second A");
        var below = AddBelow(project, 1, first, "First A");
        AddBelow(project, 1, first, "First B");
        AddBelow(project, 1, below, "First A 1");

        // Act
        var items = project.CalculateSummary().WorkItems;

        // Assert
        Assert.Equal(
            [("First", 1, true), ("First A", 2, true), ("First A 1", 3, false), ("First B", 2, false), ("Second", 1, true), ("Second A", 2, false), ("Last", 1, false)],
            items.Select(e => (e.Item.Name.Value, e.Level, e.IsBranch)));
    }

    [Fact]
    public void A_branch_adds_up_the_estimated_leaves_below_it_on_all_levels()
    {
        // Arrange
        var project = ProjectWith(100);
        var top = AddItem(project, 1, "Top");
        var middle = AddBelow(project, 1, top, "Middle");
        AddBelow(project, 1, middle, "A", 1, 2, 6);
        AddBelow(project, 1, middle, "Not estimated");
        AddBelow(project, 1, top, "B", 2.5m, 3, 8);
        AddItem(project, 1, "Beside", 100, 100, 100);

        // Act
        var summary = project.CalculateSummary();

        // Assert
        Assert.Equal(new EffortNumbers(3.5, 5, 14, 6.25), Find(summary, "Top").Numbers);
        Assert.Equal((3, 2), Counts(summary, "Top"));
        Assert.Equal(new EffortNumbers(1, 2, 6, 2.5), Find(summary, "Middle").Numbers);
        Assert.Equal((2, 1), Counts(summary, "Middle"));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(2)]
    public void A_branch_says_how_many_of_its_leaves_are_estimated(int estimated)
    {
        // Arrange
        var project = ProjectWith(100);
        var branch = AddItem(project, 1, "Branch");
        for (var i = 0; i < 2; i++)
        {
            if (i < estimated)
            {
                AddBelow(project, 1, branch, $"Leaf {i}", 10, 10, 10);
            }
            else
            {
                AddBelow(project, 1, branch, $"Leaf {i}");
            }
        }

        // Act
        var summary = project.CalculateSummary();

        // Assert: nothing estimated is no number, and never 0
        Assert.Equal((2, estimated), Counts(summary, "Branch"));
        Assert.Equal(estimated > 0 ? estimated * 10d : null, Find(summary, "Branch").Numbers?.Expected);
    }

    [Fact]
    public void An_estimate_that_a_branch_kept_does_not_count()
    {
        // Arrange: a branch keeps the estimate it had as a leaf
        var project = ProjectWith(100);
        AddItem(project, 1, "Former leaf", 500, 500, 500);
        var former = Find(project.CalculateSummary(), "Former leaf").Item;
        AddBelow(project, 1, former.Id, "Child", 7, 7, 7);

        // Act
        var summary = project.CalculateSummary();

        // Assert
        Assert.NotNull(former.Estimate);
        Assert.Equal(new EffortNumbers(7, 7, 7, 7), Find(summary, "Former leaf").Numbers);
        Assert.Equal((1, 1), Counts(summary, "Former leaf"));
    }

    [Fact]
    public void A_leaf_has_its_own_numbers_and_0_is_an_estimate()
    {
        // Arrange
        var project = ProjectWith(100);
        AddItem(project, 1, "Free", 0, 0, 0);
        AddItem(project, 1, "Open");

        // Act
        var summary = project.CalculateSummary();

        // Assert
        Assert.Equal((new EffortNumbers(0, 0, 0, 0), (1, 1)), (Find(summary, "Free").Numbers, Counts(summary, "Free")));
        Assert.Equal((null, (1, 0)), (Find(summary, "Open").Numbers, Counts(summary, "Open")));
    }

    [Fact]
    public void All_8_levels_have_the_sum_of_the_lowest_one()
    {
        // Arrange
        var project = ProjectWith(100);
        var parent = AddItem(project, 1, "Level 1");
        for (var level = 2; level < WorkBreakdown.MaxLevels; level++)
        {
            parent = AddBelow(project, 1, parent, $"Level {level}");
        }

        AddBelow(project, 1, parent, "Level 8", 1, 2, 3);

        // Act
        var items = project.CalculateSummary().WorkItems;

        // Assert
        Assert.Equal(Enumerable.Range(1, WorkBreakdown.MaxLevels), items.Select(e => e.Level));
        Assert.All(items, e => Assert.Equal(new EffortNumbers(1, 2, 3, 2), e.Numbers));
    }

    [Fact]
    public void A_project_without_work_items_has_an_empty_list() => Assert.Empty(ProjectWith(100).CalculateSummary().WorkItems);

    private static Guid AddBelow(Project project, int area, Guid parentId, string name)
        => project.AddWorkItem(project.Areas.ElementAt(area - 1).Id, parentId, WorkItemTree.Name(name)).Id;

    private static void AddBelow(Project project, int area, Guid parentId, string name, decimal optimistic, decimal mostLikely, decimal pessimistic)
    {
        var item = project.AddWorkItem(project.Areas.ElementAt(area - 1).Id, parentId, WorkItemTree.Name(name));
        project.EstimateWorkItem(item.Id, WorkItemTree.Estimate(optimistic, mostLikely, pessimistic), item.EstimateConcurrencyToken);
    }

    private static WorkItemSummary Find(ProjectSummary summary, string name) => summary.WorkItems.Single(e => e.Item.Name.Value == name);

    private static (int LeafCount, int EstimatedLeafCount) Counts(ProjectSummary summary, string name)
    {
        var item = Find(summary, name);
        return (item.LeafCount, item.EstimatedLeafCount);
    }
}

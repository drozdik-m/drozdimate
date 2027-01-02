using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Domain.Tests.Projects.WorkItems;

/// <summary>
/// A project with two areas, "Design" and "Build", whose work items are written and read as indented text.
/// </summary>
/// <remarks>
/// Each level is indented by one space, so a whole tree is one readable assertion:
/// <c>["A", " A1", " A2", "B"]</c>.
/// </remarks>
internal sealed class WorkItemTree
{
    public WorkItemTree(params string[] designItems)
    {
        Project = Project.Create(ProjectName.CreateOrThrow("Garden"), Guid.CreateVersion7());
        Project.SetUpAreas([Area("Design"), Area("Build")]);
        Design = Project.Areas.First().Id;
        Build = Project.Areas.Last().Id;
        AddAll(Design, designItems);
    }

    public Project Project { get; }

    public Guid Design { get; }

    public Guid Build { get; }

    public WorkBreakdown Breakdown => Project.WorkBreakdown ?? throw new InvalidOperationException("Not loaded.");

    public ProjectWorkItem this[string name] => Breakdown.Items.Single(e => e.Name.Value == name);

    /// <summary>
    /// The tree "A" (A1, A2), "B" with estimates: A keeps its own from the time before it had children, A1 has one, A2 and B have none.
    /// </summary>
    /// <returns>The tree.</returns>
    public static WorkItemTree WithEstimates()
    {
        var tree = new WorkItemTree("A");
        tree.SetEstimate("A", Estimate(10, 20, 30));
        tree.Project.AddWorkItem(tree.Design, tree["A"].Id, Name("A1"));
        tree.Project.AddWorkItem(tree.Design, tree["A"].Id, Name("A2"));
        tree.SetEstimate("A1", Estimate(1, 2, 6));
        tree.AddAll(tree.Design, "B");
        return tree;
    }

    public static WorkItemName Name(string name) => WorkItemName.CreateOrThrow(name);

    public static WorkItemDescription Text(string text) => WorkItemDescription.CreateOrThrow(text);

    public static ThreePointEstimate Estimate(decimal optimistic, decimal mostLikely, decimal pessimistic)
        => ThreePointEstimate.Create(ManHours.CreateOrThrow(optimistic), ManHours.CreateOrThrow(mostLikely), ManHours.CreateOrThrow(pessimistic));

    /// <summary>
    /// Estimates a leaf, whatever its version.
    /// </summary>
    /// <param name="name">The leaf.</param>
    /// <param name="estimate">The estimate.</param>
    public void SetEstimate(string name, ThreePointEstimate estimate)
        => Project.EstimateWorkItem(this[name].Id, estimate, this[name].EstimateConcurrencyToken);

    /// <summary>
    /// Adds items under an area from their indented names.
    /// </summary>
    /// <param name="areaId">The area.</param>
    /// <param name="items">The names, each parent before its children.</param>
    public void AddAll(Guid areaId, params string[] items)
    {
        var path = new List<Guid>();
        foreach (var item in items)
        {
            var depth = item.Length - item.TrimStart(' ').Length;
            path.RemoveRange(depth, path.Count - depth);
            var added = Project.AddWorkItem(areaId, path.Count > 0 ? path[^1] : null, Name(item));
            path.Add(added.Id);
        }
    }

    /// <summary>
    /// Adds a chain of items, each under the previous one, named "L1" to "L{levels}".
    /// </summary>
    /// <param name="areaId">The area.</param>
    /// <param name="levels">The length of the chain.</param>
    public void AddChain(Guid areaId, int levels)
        => AddAll(areaId, [.. Enumerable.Range(1, levels).Select(i => new string(' ', i - 1) + $"L{i}")]);

    /// <summary>
    /// Adds top-level items until the project has <paramref name="total"/> of them.
    /// </summary>
    /// <param name="total">The number of items on all levels.</param>
    public void FillUpTo(int total)
    {
        for (var i = Breakdown.Items.Count + 1; i <= total; i++)
        {
            Project.AddWorkItem(Build, null, Name($"Filler {i}"));
        }
    }

    /// <summary>
    /// Asserts the tree of the Design area, and that every invariant of the breakdown holds.
    /// </summary>
    /// <param name="expected">The indented names.</param>
    public void AssertDesign(params string[] expected) => AssertTree(Design, expected);

    /// <summary>
    /// Asserts the tree of an area, and that every invariant of the breakdown holds.
    /// </summary>
    /// <param name="areaId">The area.</param>
    /// <param name="expected">The indented names.</param>
    public void AssertTree(Guid areaId, params string[] expected)
    {
        Assert.Equal(expected, Lines(areaId, null, string.Empty));
        AssertInvariants();
    }

    private static ProjectAreaDefinition Area(string name)
        => new(ProjectAreaName.CreateOrThrow(name), ProjectAreaDescription.Empty, WorkloadShare.CreateOrThrow(50));

    private void AssertInvariants()
    {
        Assert.True(Breakdown.Items.Count <= WorkBreakdown.MaxItems);
        foreach (var siblings in Breakdown.Items.GroupBy(e => (e.AreaId, e.ParentWorkItemId)))
        {
            Assert.Equal(Enumerable.Range(1, siblings.Count()), siblings.Select(e => e.Position).Order());
        }

        foreach (var item in Breakdown.Items)
        {
            Assert.InRange(Breakdown.LevelOf(item.Id), 1, WorkBreakdown.MaxLevels);
            if (item.ParentWorkItemId is not null)
            {
                Assert.Equal(item.AreaId, Breakdown.Items.Single(e => e.Id == item.ParentWorkItemId).AreaId);
                Assert.False(item.ModuleId is not null && Breakdown.ModuleOf(item.ParentWorkItemId.Value) is not null, $"{item.Name.Value} has an own module although it follows one.");
            }
        }
    }

    private IEnumerable<string> Lines(Guid areaId, Guid? parentId, string indent)
        => Breakdown.Items
            .Where(e => e.AreaId == areaId && e.ParentWorkItemId == parentId)
            .OrderBy(e => e.Position)
            .SelectMany(e => Lines(areaId, e.Id, indent + " ").Prepend(indent + e.Name.Value));
}

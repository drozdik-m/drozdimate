using System.Net;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>GET /api/projects/{projectId}/work-items</c> (contracts/http-api.md of feature 005, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectWorkItemsTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_items_of_all_areas_are_listed_in_order_with_their_branches()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "  A1a", " A2", "B"], ["C", " C1"]);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        var items = (await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(response)).Items;
        Assert.Equal(items.OrderBy(e => e.AreaId).ThenBy(e => e.ParentWorkItemId).ThenBy(e => e.Position), items);
        Assert.Equal(["A", "A1", "A1a", "A2", "B", "C", "C1"], items.Select(e => e.Name).Order());
        Assert.Equal(["A", "A1", "C"], items.Where(e => e.IsBranch).Select(e => e.Name).Order());
        Assert.All(items, e =>
        {
            var expected = scenario[e.Name];
            Assert.Equal(
                (expected.Id, expected.AreaId, expected.ParentWorkItemId, expected.Position, expected.ConcurrencyToken),
                (e.Id, e.AreaId, e.ParentWorkItemId, e.Position, e.Version));
        });
    }

    [Fact]
    public async Task Estimates_come_with_their_versions_also_the_kept_one_of_a_branch()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B", "C"], arrange: project =>
        {
            ProjectTestData.EstimateItem(project, "A", 0.25m, 1_000, 2.5m);
            ProjectTestData.EstimateItem(project, "B", 4, 14, 6);
            var branch = project.WorkBreakdown!.Items.Single(e => e.Name.Value == "B");
            project.AddWorkItem(branch.AreaId, branch.Id, WorkItemName.CreateOrThrow("B1"));
        });

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        var items = (await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(response)).Items.ToDictionary(e => e.Name);
        Assert.Equal((0.25m, 1_000m, 2.5m), Numbers("A"));
        Assert.Equal((4m, 14m, 6m), Numbers("B"));
        Assert.True(items["B"].IsBranch);
        Assert.Null(items["B1"].Estimate);
        Assert.Null(items["C"].Estimate);
        Assert.All(items.Values, e => Assert.Equal(scenario[e.Name].EstimateConcurrencyToken, e.EstimateVersion));

        (decimal? Optimistic, decimal? Pessimistic, decimal? MostLikely) Numbers(string name)
            => (items[name].Estimate?.Optimistic, items[name].Estimate?.Pessimistic, items[name].Estimate?.MostLikely);
    }

    [Fact]
    public async Task A_project_without_items_has_an_empty_list()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, []);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        Assert.Empty((await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(response)).Items);
    }

    [Fact]
    public async Task Texts_of_the_maximum_length_come_back_complete()
    {
        // Arrange
        var name = new string('ř', WorkItemLimits.NameMaxLength);
        var description = new string('登', WorkItemLimits.DescriptionMaxLength);
        await using var scenario = await WorkItemScenario.CreateAsync(_data, [name], arrange: project =>
        {
            var item = project.WorkBreakdown!.Items.Single();
            project.DescribeWorkItem(item.Id, WorkItemDescription.CreateOrThrow(description), item.ConcurrencyToken);
        });

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        var item = Assert.Single((await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(response)).Items);
        Assert.Equal((name, description), (item.Name, item.Description));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}

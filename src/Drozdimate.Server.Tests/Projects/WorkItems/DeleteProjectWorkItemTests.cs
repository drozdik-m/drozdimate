using System.Net;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Server.Tests.Projects.Risks;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>DELETE /api/projects/{projectId}/work-items/{itemId}</c> (contracts/http-api.md of feature 005, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DeleteProjectWorkItemTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_subtree_goes_and_the_answer_holds_everything_to_undo_it()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B", " B1", "  B1a", "C"], arrange: project =>
        {
            var item = project.WorkBreakdown!.Items.Single(e => e.Name.Value == "B1a");
            project.DescribeWorkItem(item.Id, WorkItemDescription.CreateOrThrow("Details."), item.ConcurrencyToken);
        });

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await DeleteAsync(scenario, "B"));

        // Assert
        Assert.Equal((scenario.Design, null), (deleted.AreaId, deleted.ParentWorkItemId));
        Assert.Equal([scenario["A"].Id], deleted.PreviousSiblingIds);
        Assert.Equal(
            [
                (scenario["B"].Id, null, "B", string.Empty),
                (scenario["B1"].Id, scenario["B"].Id, "B1", string.Empty),
                (scenario["B1a"].Id, scenario["B1"].Id, "B1a", "Details."),
            ],
            deleted.Items.Select(e => (e.Id, e.ParentWorkItemId, e.Name, e.Description)));
        await scenario.AssertDesignAsync("A", "C");
    }

    [Fact]
    public async Task Without_its_last_child_the_parent_is_a_leaf()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"]);

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await DeleteAsync(scenario, "A1"));

        // Assert
        Assert.Equal(scenario["A"].Id, deleted.ParentWorkItemId);
        var list = await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(await scenario.SendAsync(HttpMethod.Get, string.Empty));
        Assert.False(Assert.Single(list.Items).IsBranch);
    }

    [Fact]
    public async Task An_unknown_item_gets_404()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Delete, $"/{Guid.NewGuid()}");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task The_answer_holds_every_estimate_also_a_kept_one()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateWithEstimatesAsync(_data);

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await DeleteAsync(scenario, "A"));

        // Assert
        Assert.Equal(
            [("A", 10, 20, 30), ("A1", 1, 2.5m, 6), ("A2", null, null, null)],
            deleted.Items.Select(e => (e.Name, e.Estimate?.Optimistic, e.Estimate?.MostLikely, e.Estimate?.Pessimistic)));
    }

    [Fact]
    public async Task Risks_lose_their_links_to_the_branch_and_the_answer_names_them()
    {
        // Arrange: one risk is linked to the branch, one below it and one to another item
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("A", WorkItem: "Plan"), new("B", WorkItem: "Draw"), new("C", WorkItem: "Build")]);

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await scenario.DeleteWorkItemAsync("Plan"));

        // Assert
        Assert.Equal([(scenario["A"].Id, scenario.WorkItem("Plan")), (scenario["B"].Id, scenario.WorkItem("Draw"))], deleted.RiskLinks.Select(e => (e.RiskId, e.WorkItemId)));
        await scenario.AssertStoredAsync(new TestRisk("A"), new TestRisk("B"), new TestRisk("C", WorkItem: "Build"));
        await scenario.AssertVersionsAsync();
    }

    [Fact]
    public async Task Without_a_linked_risk_the_answer_names_none()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("A", WorkItem: "Draw")]);

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await scenario.DeleteWorkItemAsync("Build"));

        // Assert
        Assert.Empty(deleted.RiskLinks);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task The_answer_holds_every_own_module()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", " A2"], arrange: project =>
        {
            ProjectTestData.AddModules(project, "M1");
            ProjectTestData.Assign(project, "M1", "A2");
        });

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await DeleteAsync(scenario, "A"));

        // Assert
        Assert.Equal([null, null, scenario.Module("M1")], deleted.Items.Select(e => e.ModuleId));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DeleteAsync(WorkItemScenario scenario, string item)
        => scenario.SendAsync(HttpMethod.Delete, $"/{scenario[item].Id}");
}

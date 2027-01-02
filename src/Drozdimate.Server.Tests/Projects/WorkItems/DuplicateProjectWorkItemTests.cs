using System.Net;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>POST /api/projects/{projectId}/work-items/{itemId}/duplicate</c> (contracts/http-api.md of feature 005, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DuplicateProjectWorkItemTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_subtree_is_stored_again_as_the_next_sibling()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "B"], arrange: project =>
        {
            var child = project.WorkBreakdown!.Items.Single(e => e.Name.Value == "A1");
            project.DescribeWorkItem(child.Id, WorkItemDescription.CreateOrThrow("Details."), child.ConcurrencyToken);
        });

        // Act
        var copies = (await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(await DuplicateAsync(scenario, "A"))).Items;

        // Assert
        Assert.Equal([("A", string.Empty, true, 2), ("A1", "Details.", false, 1)], copies.Select(e => (e.Name, e.Description, e.IsBranch, e.Position)));
        Assert.Equal(copies[0].Id, copies[1].ParentWorkItemId);
        Assert.DoesNotContain(copies, e => e.Id == scenario["A"].Id || e.Id == scenario["A1"].Id);
        await scenario.AssertDesignAsync("A", " A1", "A", " A1", "B");
        Assert.Equal("Details.", (await scenario.ReadStoredAsync()).Items.Single(e => e.Id == copies[1].Id).Description.Value);
    }

    [Fact]
    public async Task A_leaf_gets_one_copy()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", " A2"]);

        // Act
        var copies = (await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(await DuplicateAsync(scenario, "A1"))).Items;

        // Assert
        Assert.Equal(scenario["A"].Id, Assert.Single(copies).ParentWorkItemId);
        await scenario.AssertDesignAsync("A", " A1", " A1", " A2");
    }

    [Fact]
    public async Task A_copy_may_fill_the_project()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"], WorkItemScenario.Fillers(WorkItemLimits.MaxItems - 4));

        // Act
        var response = await DuplicateAsync(scenario, "A");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(WorkItemLimits.MaxItems, (await scenario.ReadStoredAsync()).Items.Count);
    }

    [Fact]
    public async Task Nothing_is_copied_when_only_a_part_would_fit()
    {
        // Arrange: a subtree of 2 with room for 1
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"], WorkItemScenario.Fillers(WorkItemLimits.MaxItems - 3));

        // Act
        var response = await DuplicateAsync(scenario, "A");

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.LimitReached);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_item_gets_404()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, $"/{Guid.NewGuid()}/duplicate");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task The_copies_have_equal_estimates_with_versions_of_their_own()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateWithEstimatesAsync(_data);

        // Act
        var copies = (await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(await DuplicateAsync(scenario, "A"))).Items;

        // Assert
        Assert.Equal([(10, 20, 30), (1, 2.5m, 6), null], await scenario.ReadEstimatesAsync(copies.Select(e => e.Id)));
        Assert.Equal([10, 1, null], copies.Select(e => e.Estimate?.Optimistic));
        string[] originals = ["A", "A1", "A2"];
        Assert.Empty(copies.Select(e => e.EstimateVersion).Intersect(originals.Select(e => scenario[e].EstimateConcurrencyToken)));
    }

    [Fact]
    public async Task An_estimate_of_the_copy_leaves_the_original_alone()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateWithEstimatesAsync(_data);
        var copy = Assert.Single((await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(await DuplicateAsync(scenario, "A1"))).Items);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{copy.Id}/estimate", new EstimateWorkItemRequest { Estimate = null, Version = copy.EstimateVersion });

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal([(1, 2.5m, 6), null], await scenario.ReadEstimatesAsync(scenario["A1"].Id, copy.Id));
    }

    [Fact]
    public async Task The_copies_have_the_same_modules_with_versions_of_their_own()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", " A2"], arrange: project =>
        {
            ProjectTestData.AddModules(project, "M1", "M2");
            ProjectTestData.Assign(project, "M1", "A1");
            ProjectTestData.Assign(project, "M2", "A2");
        });

        // Act
        var copies = (await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(await DuplicateAsync(scenario, "A"))).Items;

        // Assert
        Assert.Equal([null, scenario.Module("M1"), scenario.Module("M2")], copies.Select(e => e.ModuleId));
        string[] originals = ["A", "A1", "A2"];
        Assert.Empty(copies.Select(e => e.ModuleVersion).Intersect(originals.Select(e => scenario[e].ModuleConcurrencyToken)));
        await scenario.AssertOwnModulesAsync("A1: M1", "A1: M1", "A2: M2", "A2: M2");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DuplicateAsync(WorkItemScenario scenario, string item)
        => scenario.SendAsync(HttpMethod.Post, $"/{scenario[item].Id}/duplicate");
}

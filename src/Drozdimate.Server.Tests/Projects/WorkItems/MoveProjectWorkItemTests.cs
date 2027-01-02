using System.Net;
using Drozdimate.Business.Api.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>PUT /api/projects/{projectId}/work-items/{itemId}/place</c> (contracts/http-api.md of feature 005, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class MoveProjectWorkItemTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    /// <summary>
    /// Gets moves inside the tree A (A1), B, C: item, new parent, neighbor to follow, and the stored tree.
    /// </summary>
    public static TheoryData<string, string?, string?, string[]> Moves => new()
    {
        { "C", null, null, ["C", "A", " A1", "B"] },
        { "A", null, "C", ["B", "C", "A", " A1"] },
        { "A", null, "B", ["B", "A", " A1", "C"] },
        { "A", "B", null, ["B", " A", "  A1", "C"] },
        { "C", "A", "A1", ["A", " A1", " C", "B"] },
        { "A1", null, "A", ["A", "A1", "B", "C"] },
    };

    [Theory]
    [MemberData(nameof(Moves))]
    public async Task The_subtree_is_stored_in_its_new_place(string item, string? parent, string? after, string[] expected)
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "B", "C"]);

        // Act
        var response = await MoveAsync(scenario, item, scenario.Design, IdOf(scenario, parent), IdOf(scenario, after));

        // Assert
        var model = await WorkItemScenario.ReadAsync<MovedWorkItemModel>(response);
        Assert.Equal((scenario[item].Id, IdOf(scenario, parent), scenario[item].ConcurrencyToken), (model.Item.Id, model.Item.ParentWorkItemId, model.Item.Version));
        Assert.Empty(model.ModuleChanges);
        await scenario.AssertDesignAsync(expected);
    }

    [Fact]
    public async Task A_move_to_another_area_takes_the_subtree_along()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "  A1a", "B"], ["C"]);

        // Act
        var response = await MoveAsync(scenario, "A", scenario.Build, null, scenario["C"].Id);

        // Assert
        Assert.Equal(scenario.Build, (await WorkItemScenario.ReadAsync<MovedWorkItemModel>(response)).Item.AreaId);
        await scenario.AssertDesignAsync("B");
        await scenario.AssertTreeAsync(scenario.Build, "C", "A", " A1", "  A1a");
    }

    [Fact]
    public async Task A_move_into_an_empty_area_is_its_first_item()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);

        // Act
        var response = await MoveAsync(scenario, "A", scenario.Build, null, null);

        // Assert
        Assert.Equal(1, (await WorkItemScenario.ReadAsync<MovedWorkItemModel>(response)).Item.Position);
        await scenario.AssertDesignAsync();
        await scenario.AssertTreeAsync(scenario.Build, "A");
    }

    [Fact]
    public async Task A_move_to_the_same_place_changes_nothing()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B"]);

        // Act
        var response = await MoveAsync(scenario, "B", scenario.Design, null, scenario["A"].Id);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_subtree_may_reach_the_deepest_level_and_not_go_below_it()
    {
        // Arrange: a chain of 7 levels and a subtree of 2
        await using var scenario = await WorkItemScenario.CreateAsync(_data, WorkItemScenario.Chain(WorkItemLimits.MaxLevels - 1), ["A", " A1"]);

        // Act
        var tooDeep = await MoveAsync(scenario, "A", scenario.Design, scenario["L7"].Id, null);
        var deepest = await MoveAsync(scenario, "A", scenario.Design, scenario["L6"].Id, null);

        // Assert
        await WorkItemScenario.AssertProblemAsync(tooDeep, HttpStatusCode.BadRequest, WorkItemErrorCodes.TooDeep);
        Assert.Equal(HttpStatusCode.OK, deepest.StatusCode);
        await scenario.AssertTreeAsync(scenario.Build);
    }

    [Fact]
    public async Task A_move_into_the_own_subtree_gets_400()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"]);

        // Act
        var response = await MoveAsync(scenario, "A", scenario.Design, scenario["A1"].Id, null);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.MoveIntoItself);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_missing_parent_or_neighbor_gets_409()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B"]);

        // Act
        var parent = await MoveAsync(scenario, "A", scenario.Design, Guid.NewGuid(), null);
        var neighbor = await MoveAsync(scenario, "A", scenario.Design, null, Guid.NewGuid());

        // Assert
        await WorkItemScenario.AssertProblemAsync(parent, HttpStatusCode.Conflict, WorkItemErrorCodes.MoveTargetChanged);
        await WorkItemScenario.AssertProblemAsync(neighbor, HttpStatusCode.Conflict, WorkItemErrorCodes.MoveTargetChanged);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_move_to_another_area_keeps_every_estimate()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateWithEstimatesAsync(_data);

        // Act
        await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await MoveAsync(scenario, "A", scenario.Build, null, null));

        // Assert
        await scenario.AssertTreeAsync(scenario.Build, "A", " A1", " A2");
        Assert.Equal([(10, 20, 30), (1, 2.5m, 6), null], await scenario.ReadEstimatesAsync(scenario["A"].Id, scenario["A1"].Id, scenario["A2"].Id));
    }

    [Fact]
    public async Task Without_its_last_child_the_parent_has_its_own_estimate_again()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateWithEstimatesAsync(_data);

        // Act
        await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await MoveAsync(scenario, "A1", scenario.Design, null, null));
        await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await MoveAsync(scenario, "A2", scenario.Design, null, null));

        // Assert
        var list = await WorkItemScenario.ReadAsync<ProjectWorkItemsModel>(await scenario.SendAsync(HttpMethod.Get, string.Empty));
        var parent = list.Items.Single(e => e.Name == "A");
        Assert.Equal((false, 10, 20, 30), (parent.IsBranch, parent.Estimate?.Optimistic, parent.Estimate?.MostLikely, parent.Estimate?.Pessimistic));
    }

    [Fact]
    public async Task Without_a_module_above_the_own_modules_stay()
    {
        // Arrange
        await using var scenario = await CreateWithModulesAsync();

        // Act
        var model = await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await MoveAsync(scenario, "A", scenario.Build, null, null));

        // Assert
        Assert.Empty(model.ModuleChanges);
        await scenario.AssertOwnModulesAsync("A1: M1", "B: M2");
    }

    [Theory]
    [InlineData("B")]
    [InlineData("B1")]
    public async Task Below_an_item_that_has_or_follows_a_module_the_own_modules_go(string parent)
    {
        // Arrange
        await using var scenario = await CreateWithModulesAsync();

        // Act
        var model = await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await MoveAsync(scenario, "A", scenario.Design, scenario[parent].Id, null));

        // Assert
        Assert.Equal(["A1: M1 > -"], scenario.Describe(model.ModuleChanges));
        Assert.Equal((null, scenario["A"].ModuleConcurrencyToken), (model.Item.ModuleId, model.Item.ModuleVersion));
        await scenario.AssertOwnModulesAsync("B: M2");
    }

    [Fact]
    public async Task The_moved_item_loses_its_own_module_too()
    {
        // Arrange
        await using var scenario = await CreateWithModulesAsync();

        // Act
        var model = await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await MoveAsync(scenario, "A1", scenario.Design, scenario["B"].Id, null));

        // Assert
        Assert.Equal(["A1: M1 > -"], scenario.Describe(model.ModuleChanges));
        Assert.Equal((null, model.ModuleChanges[0].ModuleVersion), (model.Item.ModuleId, model.Item.ModuleVersion));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Guid? IdOf(WorkItemScenario scenario, string? name) => name is not null ? scenario[name].Id : null;

    private static Task<HttpResponseMessage> MoveAsync(WorkItemScenario scenario, string item, Guid areaId, Guid? parentId, Guid? afterId)
        => scenario.SendAsync(HttpMethod.Put, $"/{scenario[item].Id}/place", new MoveWorkItemRequest { AreaId = areaId, ParentWorkItemId = parentId, AfterItemId = afterId });

    private Task<WorkItemScenario> CreateWithModulesAsync() => WorkItemScenario.CreateAsync(_data, ["A", " A1", "B", " B1"], arrange: project =>
    {
        ProjectTestData.AddModules(project, "M1", "M2");
        ProjectTestData.Assign(project, "M1", "A1");
        ProjectTestData.Assign(project, "M2", "B");
    });
}

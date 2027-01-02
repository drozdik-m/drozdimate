using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Server.Idempotency;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>PUT /api/projects/{projectId}/work-items/{itemId}/module/restore</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RestoreProjectWorkItemModulesTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task An_undo_brings_back_every_module()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var removed = await AssignBranchAsync(scenario);

        // Act
        var changes = await ReadAsync(await RestoreAsync(scenario, "A", removed));

        // Assert
        Assert.Equal(["A: M1 > -", "A1: - > M1", "A2: - > M2"], scenario.Describe(changes));
        await scenario.AssertOwnModulesAsync("A1: M1", "A2: M2", "C: M3");
    }

    [Fact]
    public async Task Items_changed_meanwhile_are_skipped()
    {
        // Arrange: M2 is deleted, so A2 cannot get it back
        await using var scenario = await CreateAsync();
        var removed = await AssignBranchAsync(scenario);
        var delete = await ProjectTestData.ClientOf(scenario.App).SendAsync(
            WithKey(new HttpRequestMessage(HttpMethod.Delete, $"/api/projects/{scenario.Project.Id}/modules/{scenario.Module("M2")}?workItems=0&risks=0&boundaries=0")),
            TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);

        // Act
        var changes = await ReadAsync(await RestoreAsync(scenario, "A", removed));

        // Assert
        Assert.Equal(["A: M1 > -", "A1: - > M1"], scenario.Describe(changes));
        await scenario.AssertOwnModulesAsync("A1: M1", "C: M3");
    }

    [Fact]
    public async Task A_branch_assigned_again_meanwhile_gets_409()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var removed = await AssignBranchAsync(scenario);
        await ReadAsync(await scenario.AssignAsync("A", scenario.Module("M2"), removed[0].ModuleVersion));

        // Act
        var response = await RestoreAsync(scenario, "A", removed);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.EntryModuleChanged);
        await scenario.AssertOwnModulesAsync("A: M2", "C: M3");
    }

    [Fact]
    public async Task After_a_move_and_the_move_back_every_module_is_back()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var moved = await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await MoveAsync(scenario, "A", scenario["C"].Id));
        await scenario.AssertOwnModulesAsync("C: M3");

        // Act
        await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await MoveAsync(scenario, "A", null));
        var changes = await ReadAsync(await RestoreAsync(scenario, "A", moved.ModuleChanges, moved.Item.ModuleVersion));

        // Assert
        Assert.Equal(["A1: - > M1", "A2: - > M2"], scenario.Describe(changes));
        await scenario.AssertDesignAsync("A", " A1", " A2", "C");
        await scenario.AssertOwnModulesAsync("A1: M1", "A2: M2", "C: M3");
    }

    [Fact]
    public async Task Below_an_item_with_a_module_the_undo_gets_409()
    {
        // Arrange: the item was not moved back
        await using var scenario = await CreateAsync();
        var moved = await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await MoveAsync(scenario, "A", scenario["C"].Id));

        // Act
        var response = await RestoreAsync(scenario, "A", moved.ModuleChanges, moved.Item.ModuleVersion);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.WorkItemFollowsModule);
        await scenario.AssertOwnModulesAsync("C: M3");
    }

    [Fact]
    public async Task Modules_of_another_project_count_as_gone()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var foreign = (await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me)).Id;
        var removed = await AssignBranchAsync(scenario);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/module/restore", new
        {
            moduleId = foreign,
            version = removed[0].ModuleVersion,
            below = new[] { new { workItemId = removed[1].WorkItemId, moduleId = foreign, version = removed[1].ModuleVersion } },
        });

        // Assert
        Assert.Equal(["A: M1 > -"], scenario.Describe(await ReadAsync(response)));
        await scenario.AssertOwnModulesAsync("C: M3");
    }

    [Fact]
    public async Task An_unknown_item_gets_404_and_an_invalid_body_400()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var (path, moduleId, version) = ($"/{scenario["A"].Id}/module/restore", scenario.Module("M1"), scenario["A"].ModuleConcurrencyToken);
        var empty = Array.Empty<object>();
        var tooMany = Enumerable.Range(0, WorkItemLimits.MaxItems + 1).Select(_ => new { workItemId = Guid.NewGuid(), moduleId, version });

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/module/restore", new { moduleId, version, below = empty });
        HttpResponseMessage[] invalid =
        [
            await scenario.SendAsync(HttpMethod.Put, path, new { version, below = empty }),
            await scenario.SendAsync(HttpMethod.Put, path, new { moduleId, below = empty }),
            await scenario.SendAsync(HttpMethod.Put, path, new { moduleId, version }),
            await scenario.SendAsync(HttpMethod.Put, path, new { moduleId, version, below = tooMany }),
        ];

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.All(invalid, e => Assert.Equal(HttpStatusCode.BadRequest, e.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task<IReadOnlyList<WorkItemModuleChangeModel>> ReadAsync(HttpResponseMessage response)
        => (await WorkItemScenario.ReadAsync<WorkItemModuleChangesModel>(response)).Changes;

    private static async Task<IReadOnlyList<WorkItemModuleChangeModel>> AssignBranchAsync(WorkItemScenario scenario)
        => await ReadAsync(await scenario.AssignAsync("A", scenario.Module("M1")));

    private static Task<HttpResponseMessage> MoveAsync(WorkItemScenario scenario, string item, Guid? parentWorkItemId)
        => scenario.SendAsync(HttpMethod.Put, $"/{scenario[item].Id}/place", new { areaId = scenario.Design, parentWorkItemId, afterItemId = (Guid?)null });

    private static HttpRequestMessage WithKey(HttpRequestMessage request)
    {
        request.Headers.Add(IdempotencyKeyHeader.Name, Guid.NewGuid().ToString());
        return request;
    }

    // The answer that removed the modules, sent back. After a move, the item itself may be missing in it
    private static Task<HttpResponseMessage> RestoreAsync(WorkItemScenario scenario, string item, IReadOnlyList<WorkItemModuleChangeModel> removed, Guid? version = null)
    {
        var id = scenario[item].Id;
        var own = removed.SingleOrDefault(e => e.WorkItemId == id);
        return scenario.SendAsync(HttpMethod.Put, $"/{id}/module/restore", new
        {
            moduleId = own?.PreviousModuleId,
            version = own?.ModuleVersion ?? version,
            below = removed.Where(e => e.WorkItemId != id).Select(e => new { workItemId = e.WorkItemId, moduleId = e.PreviousModuleId, version = e.ModuleVersion }),
        });
    }

    // Two leaves below a branch have a module, and so has another item at the top
    private Task<WorkItemScenario> CreateAsync() => WorkItemScenario.CreateAsync(_data, ["A", " A1", " A2", "C"], arrange: project =>
    {
        ProjectTestData.AddModules(project, "M1", "M2", "M3");
        ProjectTestData.Assign(project, "M1", "A1");
        ProjectTestData.Assign(project, "M2", "A2");
        ProjectTestData.Assign(project, "M3", "C");
    });
}

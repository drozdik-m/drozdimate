using System.Net;
using Drozdimate.Business.Api.Projects.Estimation;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Server.Tests.Projects.Risks;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>POST /api/projects/{projectId}/work-items/restore</c> (contracts/http-api.md of feature 005, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RestoreProjectWorkItemsTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task An_undo_stores_the_identical_subtree_in_its_place()
    {
        // Arrange
        string[] items = ["A", "B", " B1", "  B1a", "C"];
        await using var scenario = await WorkItemScenario.CreateAsync(_data, items);
        var deleted = await DeleteAsync(scenario, "B");

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredWorkItemsModel>(await RestoreAsync(scenario, deleted));

        // Assert
        await scenario.AssertDesignAsync(items);
        Assert.False(restored.AtTopLevel);
        Assert.Equal([("B", true), ("B1", true), ("B1a", false)], restored.Items.Select(e => (e.Name, e.IsBranch)));
        Assert.Equal(deleted.Items.Select(e => e.Id), restored.Ids.Select(e => e.OldId));
        Assert.Equal(restored.Items.Select(e => e.Id), restored.Ids.Select(e => e.NewId));
    }

    [Fact]
    public async Task The_items_follow_the_nearest_earlier_sibling_still_there()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", "B", "C", "D"]);
        var deleted = await DeleteAsync(scenario, "C");
        await DeleteAsync(scenario, "B");

        // Act
        await WorkItemScenario.ReadAsync<RestoredWorkItemsModel>(await RestoreAsync(scenario, deleted));

        // Assert
        await scenario.AssertDesignAsync("A", "C", "D");
    }

    [Fact]
    public async Task With_the_parent_gone_the_items_go_to_the_top_level()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "  A1a", "B"]);
        var deleted = await DeleteAsync(scenario, "A1");
        await DeleteAsync(scenario, "A");

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredWorkItemsModel>(await RestoreAsync(scenario, deleted));

        // Assert
        Assert.True(restored.AtTopLevel);
        await scenario.AssertDesignAsync("B", "A1", " A1a");
    }

    [Fact]
    public async Task With_the_parent_too_deep_the_items_go_to_the_top_level()
    {
        // Arrange: the parent moves to level 7, where a subtree of 2 levels no longer fits
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "  A1a", .. WorkItemScenario.Chain(WorkItemLimits.MaxLevels - 2)]);
        var deleted = await DeleteAsync(scenario, "A1");
        await WorkItemScenario.ReadAsync<MovedWorkItemModel>(await scenario.SendAsync(
            HttpMethod.Put,
            $"/{scenario["A"].Id}/place",
            new MoveWorkItemRequest { AreaId = scenario.Design, ParentWorkItemId = scenario["L6"].Id, AfterItemId = null }));

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredWorkItemsModel>(await RestoreAsync(scenario, deleted));

        // Assert
        Assert.True(restored.AtTopLevel);
        Assert.Null(restored.Items[0].ParentWorkItemId);
    }

    [Fact]
    public async Task With_the_area_gone_the_restore_gets_404()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"], ["B"]);
        var deleted = await DeleteAsync(scenario, "A");
        var area = scenario.Project.Areas.First();
        var areaResponse = await ProjectTestData.ClientOf(scenario.App).DeleteAsync($"/api/projects/{scenario.Project.Id}/areas/{area.Id}?version={area.ConcurrencyToken}", TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.OK, areaResponse.StatusCode);

        // Act
        var response = await RestoreAsync(scenario, deleted);

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertTreeAsync(scenario.Build, "B");
    }

    [Fact]
    public async Task Over_the_limit_nothing_is_restored()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"], WorkItemScenario.Fillers(WorkItemLimits.MaxItems - 1));
        var deleted = await DeleteAsync(scenario, "A");
        await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await scenario.SendAsync(
            HttpMethod.Post,
            string.Empty,
            new AddWorkItemRequest { AreaId = scenario.Build, ParentWorkItemId = null, Name = "Last" }));

        // Act
        var response = await RestoreAsync(scenario, deleted);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.LimitReached);
        await scenario.AssertDesignAsync();
    }

    [Fact]
    public async Task An_invalid_copy_gets_400()
    {
        // Arrange: the child comes before its parent
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var (root, parent, child) = (Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid());
        var copy = new DeletedWorkItemsModel
        {
            AreaId = scenario.Design,
            ParentWorkItemId = null,
            PreviousSiblingIds = [],
            Items = [Item(root, null, "Root"), Item(child, parent, "Child"), Item(parent, root, "Parent")],
            RiskLinks = [],
        };

        // Act
        var response = await RestoreAsync(scenario, copy);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.RestoreInvalid);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_invalid_value_gets_400()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var copy = new DeletedWorkItemsModel { AreaId = scenario.Design, ParentWorkItemId = null, PreviousSiblingIds = [], Items = [Item(Guid.NewGuid(), null, " ")], RiskLinks = [] };

        // Act
        var response = await RestoreAsync(scenario, copy);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.NameEmpty);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_undo_stores_every_estimate_again()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateWithEstimatesAsync(_data);
        var deleted = await DeleteAsync(scenario, "A");

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredWorkItemsModel>(await RestoreAsync(scenario, deleted));

        // Assert
        Assert.Equal([10, 1, null], restored.Items.Select(e => e.Estimate?.Optimistic));
        Assert.Equal([(10, 20, 30), (1, 2.5m, 6), null], await scenario.ReadEstimatesAsync(restored.Items.Select(e => e.Id)));
    }

    [Fact]
    public async Task An_invalid_estimate_gets_400_and_nothing_is_restored()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var root = Guid.NewGuid();
        var copy = new DeletedWorkItemsModel
        {
            AreaId = scenario.Design,
            ParentWorkItemId = null,
            PreviousSiblingIds = [],
            Items = [Item(root, null, "Root"), Item(Guid.NewGuid(), root, "Child", new ThreePointEstimateModel { Optimistic = 8, MostLikely = 6, Pessimistic = 5 })],
            RiskLinks = [],
        };

        // Act
        var response = await RestoreAsync(scenario, copy);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.PessimisticBelowOptimistic);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_undo_links_the_risks_again_with_the_new_ids()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("A", WorkItem: "Plan"), new("B", WorkItem: "Draw"), new("C", WorkItem: "Build")]);
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await scenario.DeleteWorkItemAsync("Plan"));

        // Act
        var restored = await RestoreAsync(scenario, deleted);

        // Assert
        Assert.Equal([restored.Items[0].Id, restored.Items[1].Id, scenario.WorkItem("Build")], (await scenario.ReadStoredAsync()).Risks.Select(e => e.WorkItemId));
        await scenario.AssertVersionsAsync();
    }

    [Fact]
    public async Task An_undo_leaves_risks_alone_that_are_gone_or_linked_elsewhere_by_then()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("A", WorkItem: "Plan"), new("B", WorkItem: "Plan"), new("C", WorkItem: "Plan")]);
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await scenario.DeleteWorkItemAsync("Plan"));
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await scenario.PutAsync("B", "work-item", "workItemId", scenario.WorkItem("Build"))).StatusCode);

        // Act
        var restored = await RestoreAsync(scenario, deleted);

        // Assert
        Assert.Equal([scenario.WorkItem("Build"), restored.Items[0].Id], (await scenario.ReadStoredAsync()).Risks.Select(e => e.WorkItemId));
    }

    [Fact]
    public async Task Links_to_foreign_risks_and_to_items_outside_the_copy_are_ignored()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A"));
        await using var other = await RiskScenario.CreateAsync(_data, RiskScenario.Of("Foreign"), me: scenario.Me);
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await scenario.DeleteWorkItemAsync("Plan"));
        var copy = new DeletedWorkItemsModel
        {
            AreaId = deleted.AreaId,
            ParentWorkItemId = deleted.ParentWorkItemId,
            PreviousSiblingIds = deleted.PreviousSiblingIds,
            Items = deleted.Items,
            RiskLinks =
            [
                new RiskLinkModel { RiskId = other["Foreign"].Id, WorkItemId = scenario.WorkItem("Plan") },
                new RiskLinkModel { RiskId = scenario["A"].Id, WorkItemId = scenario.WorkItem("Build") },
                new RiskLinkModel { RiskId = scenario["A"].Id, WorkItemId = Guid.NewGuid() },
            ],
        };

        // Act
        await RestoreAsync(scenario, copy);

        // Assert
        await scenario.AssertUnchangedAsync();
        await other.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_undo_without_the_links_gets_400()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A"]);
        var item = new { id = Guid.NewGuid(), parentWorkItemId = (Guid?)null, name = "Restored", description = string.Empty, estimate = (object?)null, moduleId = (Guid?)null };

        // Act
        var response = await scenario.SendAsync(
            HttpMethod.Post, "/restore", new { areaId = scenario.Design, parentWorkItemId = (Guid?)null, previousSiblingIds = Array.Empty<Guid>(), items = new[] { item } });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_undo_brings_back_every_own_module()
    {
        // Arrange
        await using var scenario = await CreateWithModulesAsync();
        var deleted = await DeleteAsync(scenario, "A");

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredWorkItemsModel>(await RestoreAsync(scenario, deleted));

        // Assert
        Assert.False(restored.ModuleRemoved);
        Assert.Equal([null, scenario.Module("M1"), scenario.Module("M2")], restored.Items.Select(e => e.ModuleId));
        await scenario.AssertOwnModulesAsync("A1: M1", "A2: M2");
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task An_unknown_module_and_one_of_another_project_count_as_gone(bool ofAnotherProject)
    {
        // Arrange
        await using var scenario = await CreateWithModulesAsync();
        var moduleId = ofAnotherProject ? (await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me)).Id : Guid.NewGuid();
        var copy = new DeletedWorkItemsModel { AreaId = scenario.Design, ParentWorkItemId = null, PreviousSiblingIds = [], Items = [Item(Guid.NewGuid(), null, "Restored", moduleId: moduleId)], RiskLinks = [] };

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredWorkItemsModel>(await RestoreAsync(scenario, copy));

        // Assert
        Assert.True(restored.ModuleRemoved);
        Assert.Null(Assert.Single(restored.Items).ModuleId);
        await scenario.AssertOwnModulesAsync("A1: M1", "A2: M2");
    }

    [Fact]
    public async Task Below_an_item_with_a_module_by_now_the_items_return_without_theirs()
    {
        // Arrange
        await using var scenario = await CreateWithModulesAsync();
        var deleted = await DeleteAsync(scenario, "A1");
        Assert.Equal(HttpStatusCode.OK, (await scenario.AssignAsync("A", scenario.Module("M2"))).StatusCode);

        // Act
        await WorkItemScenario.ReadAsync<RestoredWorkItemsModel>(await RestoreAsync(scenario, deleted));

        // Assert
        await scenario.AssertDesignAsync("A", " A1", " A2");
        await scenario.AssertOwnModulesAsync("A: M2");
    }

    [Fact]
    public async Task Two_own_modules_on_one_way_get_400()
    {
        // Arrange
        await using var scenario = await CreateWithModulesAsync();
        var root = Guid.NewGuid();
        var copy = new DeletedWorkItemsModel
        {
            AreaId = scenario.Design,
            ParentWorkItemId = null,
            PreviousSiblingIds = [],
            Items = [Item(root, null, "Root", moduleId: scenario.Module("M1")), Item(Guid.NewGuid(), root, "Child", moduleId: scenario.Module("M2"))],
            RiskLinks = [],
        };

        // Act
        var response = await RestoreAsync(scenario, copy);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.RestoreInvalid);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static DeletedWorkItemModel Item(Guid id, Guid? parentId, string name, ThreePointEstimateModel? estimate = null, Guid? moduleId = null)
        => new() { Id = id, ParentWorkItemId = parentId, Name = name, Description = string.Empty, Estimate = estimate, ModuleId = moduleId };

    private static async Task<DeletedWorkItemsModel> DeleteAsync(WorkItemScenario scenario, string item)
        => await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await scenario.SendAsync(HttpMethod.Delete, $"/{scenario[item].Id}"));

    // The answer of a delete is the request of its undo, field by field
    private static Task<HttpResponseMessage> RestoreAsync(WorkItemScenario scenario, DeletedWorkItemsModel deleted)
        => scenario.SendAsync(HttpMethod.Post, "/restore", deleted);

    private static async Task<RestoredWorkItemsModel> RestoreAsync(RiskScenario scenario, DeletedWorkItemsModel deleted)
        => await WorkItemScenario.ReadAsync<RestoredWorkItemsModel>(await scenario.SendToProjectAsync(HttpMethod.Post, "/work-items/restore", deleted));

    private Task<WorkItemScenario> CreateWithModulesAsync() => WorkItemScenario.CreateAsync(_data, ["A", " A1", " A2"], arrange: project =>
    {
        ProjectTestData.AddModules(project, "M1", "M2");
        ProjectTestData.Assign(project, "M1", "A1");
        ProjectTestData.Assign(project, "M2", "A2");
    });
}

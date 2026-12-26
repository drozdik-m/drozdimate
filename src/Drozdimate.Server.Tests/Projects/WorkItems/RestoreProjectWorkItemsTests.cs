using System.Net;
using Drozdimate.Business.Api.Projects.Estimation;
using Drozdimate.Business.Api.Projects.WorkItems;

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
        await WorkItemScenario.ReadAsync<ProjectWorkItemModel>(await scenario.SendAsync(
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
        var copy = new DeletedWorkItemsModel { AreaId = scenario.Design, ParentWorkItemId = null, PreviousSiblingIds = [], Items = [Item(Guid.NewGuid(), null, " ")] };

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
        };

        // Act
        var response = await RestoreAsync(scenario, copy);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, WorkItemErrorCodes.PessimisticBelowOptimistic);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static DeletedWorkItemModel Item(Guid id, Guid? parentId, string name, ThreePointEstimateModel? estimate = null)
        => new() { Id = id, ParentWorkItemId = parentId, Name = name, Description = string.Empty, Estimate = estimate };

    private static async Task<DeletedWorkItemsModel> DeleteAsync(WorkItemScenario scenario, string item)
        => await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await scenario.SendAsync(HttpMethod.Delete, $"/{scenario[item].Id}"));

    // The answer of a delete is the request of its undo, field by field
    private static Task<HttpResponseMessage> RestoreAsync(WorkItemScenario scenario, DeletedWorkItemsModel deleted)
        => scenario.SendAsync(HttpMethod.Post, "/restore", deleted);
}

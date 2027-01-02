using System.Net;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Business.Api.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// <c>PUT /api/projects/{projectId}/work-items/{itemId}/module</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AssignProjectWorkItemToModuleTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task A_leaf_gets_and_loses_its_module()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var assigned = await ReadAsync(await scenario.AssignAsync("B", scenario.Module("M2")));
        var removed = await ReadAsync(await scenario.AssignAsync("B", null, assigned[0].ModuleVersion));

        // Assert
        Assert.Equal(["B: - > M2"], scenario.Describe(assigned));
        Assert.Equal(["B: M2 > -"], scenario.Describe(removed));
        await scenario.AssertOwnModulesAsync("A1: M1", "A2: M2");
        Assert.Equal(removed[0].ModuleVersion, (await scenario.ReadStoredAsync()).Items.Single(e => e.Id == scenario["B"].Id).ModuleConcurrencyToken);
    }

    [Fact]
    public async Task Below_a_branch_every_own_module_goes_and_is_named_in_the_answer()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var changes = await ReadAsync(await scenario.AssignAsync("A", scenario.Module("M1")));

        // Assert
        Assert.Equal(["A: - > M1", "A1: M1 > -", "A2: M2 > -"], scenario.Describe(changes));
        await scenario.AssertOwnModulesAsync("A: M1");
        var stored = (await scenario.ReadStoredAsync()).Items.ToDictionary(e => e.Id, e => e.ModuleConcurrencyToken);
        Assert.All(changes, e => Assert.Equal(stored[e.WorkItemId], e.ModuleVersion));
    }

    [Fact]
    public async Task The_same_module_again_changes_nothing()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var changes = await ReadAsync(await scenario.AssignAsync("A1", scenario.Module("M1")));

        // Assert
        Assert.Empty(changes);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_item_that_follows_another_one_gets_409()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1", "  A1a"], arrange: project =>
        {
            ProjectTestData.AddModules(project, "M1", "M2");
            ProjectTestData.Assign(project, "M1", "A");
        });

        // Act
        var another = await scenario.AssignAsync("A1a", scenario.Module("M2"));
        var none = await scenario.AssignAsync("A1a", null);

        // Assert
        await WorkItemScenario.AssertProblemAsync(another, HttpStatusCode.Conflict, ProjectVariantErrorCodes.WorkItemFollowsModule);
        await WorkItemScenario.AssertProblemAsync(none, HttpStatusCode.Conflict, ProjectVariantErrorCodes.WorkItemFollowsModule);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_module_and_one_of_another_project_get_400()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var foreign = await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me);

        // Act
        var unknown = await scenario.AssignAsync("B", Guid.NewGuid());
        var ofAnotherProject = await scenario.AssignAsync("B", foreign.Id);

        // Assert
        await WorkItemScenario.AssertProblemAsync(unknown, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNotFound);
        await WorkItemScenario.AssertProblemAsync(ofAnotherProject, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNotFound);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_item_gets_404_and_an_incomplete_body_400()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var (path, version) = ($"/{scenario["B"].Id}/module", scenario["B"].ModuleConcurrencyToken);

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/module", new { moduleId = scenario.Module("M1"), version });
        var withoutModule = await scenario.SendAsync(HttpMethod.Put, path, new { version });
        var withoutVersion = await scenario.SendAsync(HttpMethod.Put, path, new { moduleId = scenario.Module("M1") });

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.BadRequest, HttpStatusCode.BadRequest), (unknown.StatusCode, withoutModule.StatusCode, withoutVersion.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_old_version_gets_409_also_when_the_module_is_the_same_again()
    {
        // Arrange: the module goes and comes back
        await using var scenario = await CreateAsync();
        var removed = await ReadAsync(await scenario.AssignAsync("A1", null));
        await ReadAsync(await scenario.AssignAsync("A1", scenario.Module("M1"), removed[0].ModuleVersion));

        // Act
        var response = await scenario.AssignAsync("A1", scenario.Module("M2"));

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.EntryModuleChanged);
        await scenario.AssertOwnModulesAsync("A1: M1", "A2: M2");
    }

    [Fact]
    public async Task Edits_and_assignments_do_not_refuse_each_other()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var item = scenario["B"];

        // Act: each request has the version from before the other ones
        var assigned = await scenario.AssignAsync("B", scenario.Module("M1"));
        var renamed = await scenario.SendAsync(HttpMethod.Put, $"/{item.Id}/name", new { name = "Renamed", version = item.ConcurrencyToken });
        var estimated = await scenario.SendAsync(HttpMethod.Put, $"/{item.Id}/estimate", new { estimate = new { optimistic = 1, mostLikely = 2, pessimistic = 6 }, version = item.EstimateConcurrencyToken });
        var other = scenario["A1"];
        var otherRenamed = await scenario.SendAsync(HttpMethod.Put, $"/{other.Id}/name", new { name = "Renamed", version = other.ConcurrencyToken });
        var otherAssigned = await scenario.AssignAsync("A1", null);

        // Assert
        Assert.All([assigned, renamed, estimated, otherRenamed, otherAssigned], e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
    }

    [Fact]
    public async Task Of_two_assignments_of_an_item_at_once_one_gets_409()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.AssignAsync("B", scenario.Module("M1")));

        // Act
        var response = await scenario.AssignAsync("B", scenario.Module("M2"), app: app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.EntryModuleChanged);
        await scenario.AssertOwnModulesAsync("A1: M1", "A2: M2", "B: M1");
    }

    [Fact]
    public async Task A_branch_takes_the_module_an_item_below_got_meanwhile()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"], arrange: project => ProjectTestData.AddModules(project, "M1", "M2"));
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.AssignAsync("A1", scenario.Module("M2")));

        // Act
        var changes = await ReadAsync(await scenario.AssignAsync("A", scenario.Module("M1"), app: app));

        // Assert
        Assert.Equal(["A: - > M1", "A1: M2 > -"], scenario.Describe(changes));
        await scenario.AssertOwnModulesAsync("A: M1");
    }

    [Fact]
    public async Task An_item_cannot_get_a_module_when_the_branch_got_one_meanwhile()
    {
        // Arrange
        await using var scenario = await WorkItemScenario.CreateAsync(_data, ["A", " A1"], arrange: project => ProjectTestData.AddModules(project, "M1", "M2"));
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.AssignAsync("A", scenario.Module("M1")));

        // Act
        var response = await scenario.AssignAsync("A1", scenario.Module("M2"), app: app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.WorkItemFollowsModule);
        await scenario.AssertOwnModulesAsync("A: M1");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task<IReadOnlyList<WorkItemModuleChangeModel>> ReadAsync(HttpResponseMessage response)
        => (await WorkItemScenario.ReadAsync<WorkItemModuleChangesModel>(response)).Changes;

    // Two leaves below a branch have a module, and a leaf at the top has none
    private Task<WorkItemScenario> CreateAsync() => WorkItemScenario.CreateAsync(_data, ["A", " A1", " A2", "B"], arrange: project =>
    {
        ProjectTestData.AddModules(project, "M1", "M2");
        ProjectTestData.Assign(project, "M1", "A1");
        ProjectTestData.Assign(project, "M2", "A2");
    });
}

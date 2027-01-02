using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>PUT /api/projects/{projectId}/risks/{riskId}/module</c> (contracts/http-api.md of feature 018, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class AssignProjectRiskToModuleTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task It_gets_and_loses_its_module()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var assigned = await ReadAsync(await scenario.AssignAsync("A", scenario.Module("M2")));
        var stored = await scenario.ReadStoredAsync(assigned.Id);
        var removed = await ReadAsync(await scenario.AssignAsync("A", null, assigned.ModuleVersion));

        // Assert: the version of its content stays
        Assert.Equal((scenario["A"].Id, scenario.Module("M2"), scenario["A"].ConcurrencyToken), (assigned.Id, assigned.ModuleId, assigned.Version));
        Assert.Equal((assigned.ModuleId, assigned.ModuleVersion), (stored.ModuleId, stored.ModuleConcurrencyToken));
        Assert.NotEqual(scenario["A"].ModuleConcurrencyToken, assigned.ModuleVersion);
        Assert.Null(removed.ModuleId);
        Assert.Null((await scenario.ReadStoredAsync(removed.Id)).ModuleId);
    }

    [Fact]
    public async Task The_same_module_again_changes_nothing()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var answer = await ReadAsync(await scenario.AssignAsync("B", scenario.Module("M1")));

        // Assert
        Assert.Equal((scenario.Module("M1"), scenario["B"].ModuleConcurrencyToken), (answer.ModuleId, answer.ModuleVersion));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_module_and_one_of_another_project_get_400()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var foreign = await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me);

        // Act
        var unknown = await scenario.AssignAsync("A", Guid.NewGuid());
        var ofAnotherProject = await scenario.AssignAsync("A", foreign.Id);

        // Assert
        await WorkItemScenario.AssertProblemAsync(unknown, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNotFound);
        await WorkItemScenario.AssertProblemAsync(ofAnotherProject, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNotFound);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_risk_gets_404_and_an_incomplete_body_400()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        var (path, version) = ($"/{scenario["A"].Id}/module", scenario["A"].ModuleConcurrencyToken);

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
        var removed = await ReadAsync(await scenario.AssignAsync("B", null));
        await ReadAsync(await scenario.AssignAsync("B", scenario.Module("M1"), removed.ModuleVersion));

        // Act
        var response = await scenario.AssignAsync("B", scenario.Module("M2"));

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.EntryModuleChanged);
        Assert.Equal(scenario.Module("M1"), (await scenario.ReadStoredAsync(scenario["B"].Id)).ModuleId);
    }

    [Fact]
    public async Task Edits_and_assignments_do_not_refuse_each_other()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act: each request has the version from before the other one
        var assigned = await scenario.AssignAsync("A", scenario.Module("M1"));
        var edited = await EditAsync(scenario, "A");
        var otherEdited = await EditAsync(scenario, "B");
        var otherAssigned = await scenario.AssignAsync("B", null);

        // Assert
        Assert.All([assigned, edited, otherEdited, otherAssigned], e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        var stored = await scenario.ReadStoredAsync(scenario["A"].Id);
        Assert.Equal(("Edited", scenario.Module("M1")), (stored.Text.Value, stored.ModuleId));
    }

    [Fact]
    public async Task Of_two_assignments_at_once_one_gets_409()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.AssignAsync("A", scenario.Module("M1")));

        // Act
        var response = await scenario.AssignAsync("A", scenario.Module("M2"), app: app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.EntryModuleChanged);
        Assert.Equal(scenario.Module("M1"), (await scenario.ReadStoredAsync(scenario["A"].Id)).ModuleId);
    }

    [Fact]
    public async Task A_module_deleted_at_the_same_moment_gets_400()
    {
        // Arrange: nothing has M2, so its delete needs no consent
        await using var scenario = await CreateAsync();
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.DeleteModuleAsync("M2", 0));

        // Act
        var response = await scenario.AssignAsync("A", scenario.Module("M2"), app: app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectVariantErrorCodes.ModuleNotFound);
        Assert.Null((await scenario.ReadStoredAsync(scenario["A"].Id)).ModuleId);
    }

    [Theory]
    [InlineData("M2")]
    [InlineData(null)]
    public async Task A_risk_that_follows_its_work_item_gets_409(string? module)
    {
        // Arrange: "Draw" follows "Plan"
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("A", WorkItem: "Draw")], project => ProjectTestData.Assign(project, "M1", "Plan"));

        // Act
        var response = await scenario.AssignAsync("A", module is not null ? scenario.Module(module) : null);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectVariantErrorCodes.RiskFollowsWorkItem);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_risk_whose_work_item_has_no_module_can_have_its_own()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("A", WorkItem: "Draw")]);

        // Act
        var assigned = await ReadAsync(await scenario.AssignAsync("A", scenario.Module("M1")));

        // Assert
        Assert.Equal((scenario.Module("M1"), scenario.WorkItem("Draw")), (assigned.ModuleId, assigned.WorkItemId));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<ProjectRiskModel> ReadAsync(HttpResponseMessage response) => WorkItemScenario.ReadAsync<ProjectRiskModel>(response);

    private static Task<HttpResponseMessage> EditAsync(RiskScenario scenario, string text)
        => scenario.SendAsync(HttpMethod.Put, $"/{scenario[text].Id}/text", new { text = "Edited", version = scenario[text].ConcurrencyToken });

    // "A" has no module, and "B" has M1
    private Task<RiskScenario> CreateAsync()
        => RiskScenario.CreateAsync(_data, RiskScenario.Of("A", "B"), project => ProjectTestData.Assign(project, "M1", "B"));
}

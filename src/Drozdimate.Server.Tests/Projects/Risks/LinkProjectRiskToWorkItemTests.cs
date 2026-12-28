using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Business.Api.Projects.WorkItems;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>PUT /api/projects/{projectId}/risks/{riskId}/work-item</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class LinkProjectRiskToWorkItemTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("Build")]
    [InlineData("Plan")]
    [InlineData(null)]
    public async Task The_link_is_replaced_or_removed_and_everything_else_stays(string? entry)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var linked = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await LinkAsync(scenario, "A", entry));

        // Assert
        Assert.NotEqual(scenario["A"].ConcurrencyToken, linked.Version);
        await scenario.AssertStoredAsync(linked, RiskActions.Complete with { WorkItem = entry }, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task Two_risks_can_have_the_same_work_item()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var linked = await WorkItemScenario.ReadAsync<ProjectRiskModel>(await LinkAsync(scenario, "B", RiskActions.Complete.WorkItem));

        // Assert
        await scenario.AssertStoredAsync(linked, RiskActions.Complete, new TestRisk("B", WorkItem: RiskActions.Complete.WorkItem), new TestRisk("C"));
    }

    [Fact]
    public async Task An_unknown_work_item_and_one_of_another_project_are_refused()
    {
        // Arrange: the same member owns both projects
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        await using var other = await RiskScenario.CreateAsync(_data, [], me: scenario.Me);

        // Act
        var unknown = await scenario.PutAsync("A", "work-item", "workItemId", Guid.NewGuid());
        var foreign = await scenario.PutAsync("A", "work-item", "workItemId", other.WorkItem("Build"));

        // Assert
        await scenario.AssertRefusedAsync(unknown, ProjectRiskErrorCodes.WorkItemNotFound, "workItemId");
        await scenario.AssertRefusedAsync(foreign, ProjectRiskErrorCodes.WorkItemNotFound, "workItemId");
    }

    [Fact]
    public async Task A_work_item_deleted_at_the_same_moment_is_refused()
    {
        // Arrange: the entry is deleted between loading and saving
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.DeleteWorkItemAsync("Build"));

        // Act
        var response = await scenario.PutAsync("B", "work-item", "workItemId", scenario.WorkItem("Build"), app);

        // Assert
        await scenario.AssertRefusedAsync(response, ProjectRiskErrorCodes.WorkItemNotFound, "workItemId");
    }

    [Fact]
    public async Task A_link_made_while_the_work_item_is_deleted_is_removed_with_it()
    {
        // Arrange: the link is stored between loading and saving of the delete
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => LinkAsync(scenario, "B", "Build"));

        // Act
        var deleted = await WorkItemScenario.ReadAsync<DeletedWorkItemsModel>(await scenario.DeleteWorkItemAsync("Build", app));

        // Assert
        Assert.Equal([scenario["B"].Id], deleted.RiskLinks.Select(e => e.RiskId));
        await scenario.AssertStoredAsync(RiskActions.Samples);
    }

    [Fact]
    public async Task An_old_version_an_unknown_risk_and_a_missing_value_are_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act & Assert
        await scenario.AssertGuardedAsync("work-item", "workItemId", scenario.WorkItem("Build"));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> LinkAsync(RiskScenario scenario, string text, string? entry)
        => scenario.PutAsync(text, "work-item", "workItemId", entry is not null ? scenario.WorkItem(entry) : null);
}

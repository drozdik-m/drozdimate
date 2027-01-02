using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>POST /api/projects/{projectId}/risks/{riskId}/duplicate</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DuplicateProjectRiskTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_copy_is_stored_after_the_original_with_everything_it_has()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var copy = await ReadAsync(await DuplicateAsync(scenario, "A"));

        // Assert
        Assert.Equal(2, copy.Position);
        Assert.NotEqual(scenario["A"].Id, copy.Id);
        Assert.NotEqual(scenario["A"].ConcurrencyToken, copy.Version);
        await scenario.AssertStoredAsync(copy, RiskActions.Complete, RiskActions.Complete, new TestRisk("B"), new TestRisk("C"));
        Assert.Equal(scenario["A"].ConcurrencyToken, (await scenario.ReadStoredAsync(scenario["A"].Id)).ConcurrencyToken);
    }

    [Theory]
    [InlineData("A", 2)]
    [InlineData("C", 4)]
    public async Task A_copy_with_only_a_text_takes_the_next_place(string text, int position)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A", "B", "C"));

        // Act
        var copy = await ReadAsync(await DuplicateAsync(scenario, text));

        // Assert
        Assert.Equal(position, copy.Position);
        await scenario.AssertStoredAsync(copy, RiskScenario.Of(new[] { "A", "B", "C", text }.Order()));
    }

    [Fact]
    public async Task The_copy_may_fill_the_project_and_one_more_is_refused()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Fillers(ProjectRiskLimits.MaxRisks - 1));

        // Act
        var last = await DuplicateAsync(scenario, "Filler 1");
        var full = await scenario.SnapshotAsync();
        var one = await DuplicateAsync(scenario, "Filler 1");

        // Assert
        Assert.Equal(HttpStatusCode.OK, last.StatusCode);
        await WorkItemScenario.AssertProblemAsync(one, HttpStatusCode.BadRequest, ProjectRiskErrorCodes.LimitReached);
        Assert.Equal(full, await scenario.SnapshotAsync());
    }

    [Fact]
    public async Task An_unknown_risk_and_one_of_another_project_get_404()
    {
        // Arrange: the member may change the other project too
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var other = await ProjectTestData.CreateProjectWithRisksAsync(scenario.App, "Other", scenario.Me, new TestRisk("Foreign"));

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Post, $"/{Guid.NewGuid()}/duplicate");
        var foreign = await scenario.SendAsync(HttpMethod.Post, $"/{other.RiskList!.Risks.Single().Id}/duplicate");

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.NotFound), (unknown.StatusCode, foreign.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task Two_copies_made_at_the_same_moment_are_both_stored_without_a_gap()
    {
        // Arrange: the other copy is stored between loading and saving this one
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => DuplicateAsync(scenario, "A"));

        // Act
        var response = await DuplicateAsync(scenario, "A", app);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertTextsAsync("A", "A", "A", "B", "C");
    }

    [Fact]
    public async Task Entries_deleted_at_the_same_moment_are_left_out_of_the_copy()
    {
        // Arrange: both linked entries are deleted between loading and saving the copy
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, async () =>
        {
            Assert.Equal(HttpStatusCode.OK, (await scenario.DeleteWorkItemAsync("Plan")).StatusCode);
            return await scenario.DeleteBoundaryAsync("Runs in Azure");
        });

        // Act
        var copy = await ReadAsync(await DuplicateAsync(scenario, "A", app));

        // Assert
        var unlinked = RiskActions.Complete with { WorkItem = null, Boundary = null };
        await scenario.AssertStoredAsync(copy, unlinked, unlinked, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task The_copy_has_the_own_module_with_a_version_of_its_own()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A"), project => ProjectTestData.Assign(project, "M1", "A"));

        // Act
        var copy = await ReadAsync(await DuplicateAsync(scenario, "A"));

        // Assert
        Assert.Equal(scenario.Module("M1"), copy.ModuleId);
        Assert.NotEqual(scenario["A"].ModuleConcurrencyToken, copy.ModuleVersion);
        Assert.Equal(copy.ModuleVersion, (await scenario.ReadStoredAsync(copy.Id)).ModuleConcurrencyToken);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DuplicateAsync(RiskScenario scenario, string text, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Post, $"/{scenario[text].Id}/duplicate", app: app);

    private static Task<ProjectRiskModel> ReadAsync(HttpResponseMessage response) => WorkItemScenario.ReadAsync<ProjectRiskModel>(response);
}

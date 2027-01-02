using System.Net;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// <c>POST /api/projects/{projectId}/risks/restore</c> (contracts/http-api.md of feature 012, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RestoreProjectRiskTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task An_undo_stores_the_identical_risk_in_its_place()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("X"), RiskActions.Complete, new("Y")]);
        var deleted = await DeleteAsync(scenario, "A");

        // Act
        var restored = await RestoreAsync(scenario, deleted);

        // Assert
        Assert.Equal((false, false), (restored.WorkItemRemoved, restored.BoundaryRemoved));
        Assert.NotEqual(scenario["A"].Id, restored.Risk.Id);
        await scenario.AssertStoredAsync(restored.Risk, new TestRisk("X"), RiskActions.Complete, new TestRisk("Y"));
    }

    [Fact]
    public async Task A_risk_with_only_a_text_returns_after_the_nearest_earlier_one_still_there()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A", "B", "C", "D"));
        var deleted = await DeleteAsync(scenario, "C");
        await DeleteAsync(scenario, "B");

        // Act
        var restored = await RestoreAsync(scenario, deleted);

        // Assert
        await scenario.AssertStoredAsync(restored.Risk, RiskScenario.Of("A", "C", "D"));
    }

    [Fact]
    public async Task Without_any_earlier_one_it_goes_to_the_first_place()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A", "B", "C"));
        var deleted = await DeleteAsync(scenario, "B");
        await DeleteAsync(scenario, "A");

        // Act
        await RestoreAsync(scenario, deleted);

        // Assert
        await scenario.AssertTextsAsync("B", "C");
    }

    [Theory]
    [InlineData(true, false)]
    [InlineData(false, true)]
    [InlineData(true, true)]
    public async Task A_link_to_a_deleted_entry_is_left_out_and_the_answer_says_so(bool withoutWorkItem, bool withoutBoundary)
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var deleted = await DeleteAsync(scenario, "A");
        if (withoutWorkItem)
        {
            Assert.Equal(HttpStatusCode.OK, (await scenario.DeleteWorkItemAsync("Plan")).StatusCode);
        }

        if (withoutBoundary)
        {
            Assert.Equal(HttpStatusCode.OK, (await scenario.DeleteBoundaryAsync("Runs in Azure")).StatusCode);
        }

        // Act
        var restored = await RestoreAsync(scenario, deleted);

        // Assert
        Assert.Equal((withoutWorkItem, withoutBoundary), (restored.WorkItemRemoved, restored.BoundaryRemoved));
        var expected = RiskActions.Complete with { WorkItem = withoutWorkItem ? null : "Draw", Boundary = withoutBoundary ? null : "Runs in Azure" };
        await scenario.AssertStoredAsync(restored.Risk, expected, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task Over_the_limit_nothing_is_restored()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Fillers(ProjectRiskLimits.MaxRisks));
        var deleted = await DeleteAsync(scenario, "Filler 1");
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Post, string.Empty, new { texts = new[] { "In between" } })).StatusCode);
        var before = await scenario.SnapshotAsync();

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, "/restore", deleted);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectRiskErrorCodes.LimitReached);
        Assert.Equal(before, await scenario.SnapshotAsync());
    }

    [Fact]
    public async Task Values_the_domain_refuses_are_not_stored()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);

        // Act
        var text = await SendCopyAsync(scenario, text: new string('t', ProjectRiskLimits.TextMaxLength + 1));
        var description = await SendCopyAsync(scenario, description: new string('d', ProjectRiskLimits.DescriptionMaxLength + 1));
        var note = await SendCopyAsync(scenario, responseNote: new string('n', ProjectRiskLimits.ResponseNoteMaxLength + 1));
        var impact = await SendCopyAsync(scenario, impactMh: ProjectRiskLimits.ImpactMhMax + 1);
        HttpResponseMessage[] unknownNames =
        [
            await SendCopyAsync(scenario, response: "ignore"),
            await SendCopyAsync(scenario, rating: new { likelihood = "certain", impact = "minor" }),
            await SendCopyAsync(scenario, rating: new { likelihood = "rare" }),
            await SendCopyAsync(scenario, rating: new { likelihood = 7, impact = "minor" }),
        ];

        // Assert
        await WorkItemScenario.AssertProblemAsync(text, HttpStatusCode.BadRequest, ProjectRiskErrorCodes.TextTooLong);
        await WorkItemScenario.AssertProblemAsync(description, HttpStatusCode.BadRequest, ProjectRiskErrorCodes.DescriptionTooLong);
        await WorkItemScenario.AssertProblemAsync(note, HttpStatusCode.BadRequest, ProjectRiskErrorCodes.ResponseNoteTooLong);
        await WorkItemScenario.AssertProblemAsync(impact, HttpStatusCode.BadRequest, ProjectRiskErrorCodes.ImpactMhOutOfRange);
        Assert.All(unknownNames, e => Assert.Equal(HttpStatusCode.BadRequest, e.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task A_link_to_an_entry_deleted_at_the_same_moment_is_left_out(bool workItem)
    {
        // Arrange: the entry is deleted between loading and saving
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskActions.Samples);
        var deleted = await DeleteAsync(scenario, "A");
        Func<Task<HttpResponseMessage>> deleteEntry = workItem ? () => scenario.DeleteWorkItemAsync("Plan") : () => scenario.DeleteBoundaryAsync("Runs in Azure");
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, deleteEntry);

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredProjectRiskModel>(await scenario.SendAsync(HttpMethod.Post, "/restore", deleted, app: app));

        // Assert
        Assert.Equal((workItem, !workItem), (restored.WorkItemRemoved, restored.BoundaryRemoved));
        var expected = RiskActions.Complete with { WorkItem = workItem ? null : "Draw", Boundary = workItem ? "Runs in Azure" : null };
        await scenario.AssertStoredAsync(restored.Risk, expected, new TestRisk("B"), new TestRisk("C"));
    }

    [Fact]
    public async Task An_own_module_returns_while_it_exists()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A", "B"), project => ProjectTestData.Assign(project, "M1", "A"));
        var deleted = await DeleteAsync(scenario, "A");

        // Act
        var restored = await RestoreAsync(scenario, deleted);
        var again = await DeleteAsync(scenario, restored.Risk.Id);
        Assert.Equal(HttpStatusCode.NoContent, (await scenario.DeleteModuleAsync("M1", 0)).StatusCode);
        var without = await RestoreAsync(scenario, again);

        // Assert
        Assert.Equal(scenario.Module("M1"), deleted.ModuleId);
        Assert.Equal((scenario.Module("M1"), false), (restored.Risk.ModuleId, restored.ModuleRemoved));
        Assert.Equal((null, true), (without.Risk.ModuleId, without.ModuleRemoved));
        Assert.Null((await scenario.ReadStoredAsync(without.Risk.Id)).ModuleId);
    }

    [Fact]
    public async Task A_module_of_another_project_is_left_out()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A", "B"), project => ProjectTestData.Assign(project, "M1", "A"));
        var foreign = await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me);
        var deleted = await DeleteAsync(scenario, "A");

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredProjectRiskModel>(await SendCopyAsync(scenario, moduleId: foreign.Id));

        // Assert
        Assert.NotNull(deleted.ModuleId);
        Assert.Equal((null, true), (restored.Risk.ModuleId, restored.ModuleRemoved));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<DeletedProjectRiskModel> DeleteAsync(RiskScenario scenario, string text) => DeleteAsync(scenario, scenario[text].Id);

    private static async Task<DeletedProjectRiskModel> DeleteAsync(RiskScenario scenario, Guid id)
        => await WorkItemScenario.ReadAsync<DeletedProjectRiskModel>(await scenario.SendAsync(HttpMethod.Delete, $"/{id}"));

    // The answer of the delete is sent back as it is
    private static async Task<RestoredProjectRiskModel> RestoreAsync(RiskScenario scenario, DeletedProjectRiskModel deleted)
        => await WorkItemScenario.ReadAsync<RestoredProjectRiskModel>(await scenario.SendAsync(HttpMethod.Post, "/restore", deleted));

    private static Task<HttpResponseMessage> SendCopyAsync(
        RiskScenario scenario, string text = "Text", string description = "", object? rating = null, decimal? impactMh = null, string? response = null, string responseNote = "", Guid? moduleId = null)
        => scenario.SendAsync(
            HttpMethod.Post,
            "/restore",
            new { previousRiskIds = Array.Empty<Guid>(), text, description, rating, impactMh, response, responseNote, workItemId = (Guid?)null, boundaryId = (Guid?)null, moduleId });
}

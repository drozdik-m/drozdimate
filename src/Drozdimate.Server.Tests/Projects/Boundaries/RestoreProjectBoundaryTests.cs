using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Server.Tests.Projects.Risks;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>POST /api/projects/{projectId}/boundaries/restore</c> (contracts/http-api.md of feature 010, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class RestoreProjectBoundaryTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task An_undo_stores_the_identical_boundary_in_its_place()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(
            _data,
            [new(BoundaryType.Constraint, "A"), new(BoundaryType.Constraint, "B", "First\r\n\r\nThird", "Brief"), new(BoundaryType.Constraint, "C")]);
        var deleted = await DeleteAsync(scenario, "B");

        // Act
        var restored = await RestoreAsync(scenario, deleted);

        // Assert
        Assert.False(restored.SourceRemoved);
        Assert.Equal(
            (ProjectBoundaryTypeModel.Constraint, 2, "B", "First\r\n\r\nThird", scenario.Document("Brief").Id),
            (restored.Boundary.Type, restored.Boundary.Position, restored.Boundary.Text, restored.Boundary.Description, restored.Boundary.SourceDocumentId));
        Assert.NotEqual(scenario["B"].Id, restored.Boundary.Id);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "A", "B", "C");
        Assert.Equal(restored.Boundary.Version, (await scenario.ReadStoredAsync(restored.Boundary.Id)).ConcurrencyToken);
    }

    [Fact]
    public async Task The_boundary_follows_the_nearest_earlier_one_still_there()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Of(BoundaryType.Constraint, "A", "B", "C", "D"));
        var deleted = await DeleteAsync(scenario, "C");
        await DeleteAsync(scenario, "B");

        // Act
        await RestoreAsync(scenario, deleted);

        // Assert
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "A", "C", "D");
    }

    [Fact]
    public async Task Without_any_earlier_one_it_goes_to_the_first_place()
    {
        // Arrange: the only earlier one moved to another type
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Of(BoundaryType.Constraint, "A", "B", "C"));
        var deleted = await DeleteAsync(scenario, "B");
        await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/type", new { type = "exclusion" }));

        // Act
        await RestoreAsync(scenario, deleted);

        // Assert
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "B", "C");
    }

    [Fact]
    public async Task A_deleted_source_is_left_out_and_the_answer_says_so()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        var deleted = await DeleteAsync(scenario, "A");
        Assert.Equal(HttpStatusCode.OK, (await scenario.DeleteDocumentAsync("Brief")).StatusCode);

        // Act
        var restored = await RestoreAsync(scenario, deleted);

        // Assert
        Assert.True(restored.SourceRemoved);
        Assert.Null(restored.Boundary.SourceDocumentId);
        Assert.Equal("Why A", (await scenario.ReadStoredAsync(restored.Boundary.Id)).Description.Value);
    }

    [Fact]
    public async Task A_source_deleted_at_the_same_moment_is_left_out()
    {
        // Arrange: the document is deleted between loading and saving
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        var deleted = await DeleteAsync(scenario, "A");
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.DeleteDocumentAsync("Brief"));

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredProjectBoundaryModel>(await scenario.SendAsync(HttpMethod.Post, "/restore", deleted, app: app));

        // Assert
        Assert.True(restored.SourceRemoved);
        Assert.Null((await scenario.ReadStoredAsync(restored.Boundary.Id)).SourceDocumentId);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "A", "B");
    }

    [Fact]
    public async Task Over_the_limit_nothing_is_restored()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Fillers(ProjectBoundaryLimits.MaxBoundaries));
        var deleted = await DeleteAsync(scenario, "Filler 1");
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Post, string.Empty, new { type = "constraint", texts = new[] { "In between" } })).StatusCode);
        var before = await scenario.SnapshotAsync();

        // Act
        var response = await scenario.SendAsync(HttpMethod.Post, "/restore", deleted);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.LimitReached);
        Assert.Equal(before, await scenario.SnapshotAsync());
    }

    [Fact]
    public async Task Values_the_domain_refuses_are_not_stored()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);

        // Act
        var text = await SendCopyAsync(scenario, text: new string('t', ProjectBoundaryLimits.TextMaxLength + 1));
        var description = await SendCopyAsync(scenario, description: new string('d', ProjectBoundaryLimits.DescriptionMaxLength + 1));
        var type = await SendCopyAsync(scenario, type: "risk");

        // Assert
        await WorkItemScenario.AssertProblemAsync(text, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.TextTooLong);
        await WorkItemScenario.AssertProblemAsync(description, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.DescriptionTooLong);
        Assert.Equal(HttpStatusCode.BadRequest, type.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_undo_links_the_risks_again_unless_they_are_gone_or_linked_elsewhere_by_then()
    {
        // Arrange: of three linked risks, one is deleted and one gets another boundary
        await using var scenario = await RiskScenario.CreateAsync(_data, [new("A", Boundary: "Runs in Azure"), new("B", Boundary: "Runs in Azure"), new("C", Boundary: "Runs in Azure")]);
        var deleted = await WorkItemScenario.ReadAsync<DeletedProjectBoundaryModel>(await scenario.DeleteBoundaryAsync("Runs in Azure"));
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await scenario.PutAsync("B", "boundary", "boundaryId", scenario.Boundary("No native app"))).StatusCode);

        // Act
        var restored = await RestoreAsync(scenario, deleted);

        // Assert
        Assert.Equal([scenario.Boundary("No native app"), restored.Boundary.Id], (await scenario.ReadStoredAsync()).Risks.Select(e => e.BoundaryId));
        Assert.Equal(scenario["C"].ConcurrencyToken, (await scenario.ReadStoredAsync(scenario["C"].Id)).ConcurrencyToken);
    }

    [Fact]
    public async Task Links_to_foreign_risks_are_ignored_and_a_copy_without_the_links_gets_400()
    {
        // Arrange
        await using var scenario = await RiskScenario.CreateAsync(_data, RiskScenario.Of("A"));
        await using var other = await RiskScenario.CreateAsync(_data, RiskScenario.Of("Foreign"), me: scenario.Me);
        var copy = new { type = "constraint", previousBoundaryIds = Array.Empty<Guid>(), text = "Text", description = string.Empty, sourceDocumentId = (Guid?)null, moduleId = (Guid?)null };

        // Act
        var foreign = await scenario.SendToProjectAsync(
            HttpMethod.Post,
            "/boundaries/restore",
            new { copy.type, copy.previousBoundaryIds, copy.text, copy.description, copy.sourceDocumentId, copy.moduleId, linkedRiskIds = new[] { other["Foreign"].Id, Guid.NewGuid() } });
        var missing = await scenario.SendToProjectAsync(HttpMethod.Post, "/boundaries/restore", copy);

        // Assert
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.BadRequest), (foreign.StatusCode, missing.StatusCode));
        await scenario.AssertUnchangedAsync();
        await other.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_own_module_returns_while_it_exists()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Of(BoundaryType.Constraint, "A", "B"), (project, _) => ProjectTestData.Assign(project, "M1", "A"));
        var deleted = await DeleteAsync(scenario, "A");

        // Act
        var restored = await RestoreAsync(scenario, deleted);
        var again = await DeleteAsync(scenario, restored.Boundary.Id);
        Assert.Equal(HttpStatusCode.NoContent, (await scenario.DeleteModuleAsync("M1", 0)).StatusCode);
        var without = await RestoreAsync(scenario, again);

        // Assert
        Assert.Equal(scenario.Module("M1"), deleted.ModuleId);
        Assert.Equal((scenario.Module("M1"), false), (restored.Boundary.ModuleId, restored.ModuleRemoved));
        Assert.Equal((null, true), (without.Boundary.ModuleId, without.ModuleRemoved));
        Assert.Null((await scenario.ReadStoredAsync(without.Boundary.Id)).ModuleId);
    }

    [Fact]
    public async Task A_module_of_another_project_is_left_out()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Of(BoundaryType.Constraint, "A", "B"), (project, _) => ProjectTestData.Assign(project, "M1", "A"));
        var foreign = await ProjectTestData.StoreForeignModuleAsync(scenario.App, scenario.Me);
        var deleted = await DeleteAsync(scenario, "A");

        // Act
        var restored = await WorkItemScenario.ReadAsync<RestoredProjectBoundaryModel>(await SendCopyAsync(scenario, moduleId: foreign.Id));

        // Assert
        Assert.NotNull(deleted.ModuleId);
        Assert.Equal((null, true), (restored.Boundary.ModuleId, restored.ModuleRemoved));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<DeletedProjectBoundaryModel> DeleteAsync(BoundaryScenario scenario, string text) => DeleteAsync(scenario, scenario[text].Id);

    private static async Task<DeletedProjectBoundaryModel> DeleteAsync(BoundaryScenario scenario, Guid id)
        => await WorkItemScenario.ReadAsync<DeletedProjectBoundaryModel>(await scenario.SendAsync(HttpMethod.Delete, $"/{id}"));

    private static Task<HttpResponseMessage> SendCopyAsync(BoundaryScenario scenario, string type = "constraint", string text = "Text", string description = "", Guid? moduleId = null)
        => scenario.SendAsync(
            HttpMethod.Post,
            "/restore",
            new { type, previousBoundaryIds = Array.Empty<Guid>(), text, description, sourceDocumentId = (Guid?)null, moduleId, linkedRiskIds = Array.Empty<Guid>() });

    // The answer of the delete is sent back as it is
    private static async Task<RestoredProjectBoundaryModel> RestoreAsync(BoundaryScenario scenario, DeletedProjectBoundaryModel deleted)
        => await WorkItemScenario.ReadAsync<RestoredProjectBoundaryModel>(await scenario.SendAsync(HttpMethod.Post, "/restore", deleted));

    private static async Task<RestoredProjectBoundaryModel> RestoreAsync(RiskScenario scenario, DeletedProjectBoundaryModel deleted)
        => await WorkItemScenario.ReadAsync<RestoredProjectBoundaryModel>(await scenario.SendToProjectAsync(HttpMethod.Post, "/boundaries/restore", deleted));
}

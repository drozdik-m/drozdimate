using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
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
        var text = await scenario.SendAsync(HttpMethod.Post, "/restore", Copy(text: new string('t', ProjectBoundaryLimits.TextMaxLength + 1)));
        var description = await scenario.SendAsync(HttpMethod.Post, "/restore", Copy(description: new string('d', ProjectBoundaryLimits.DescriptionMaxLength + 1)));
        var type = await scenario.SendAsync(HttpMethod.Post, "/restore", Copy(type: "risk"));

        // Assert
        await WorkItemScenario.AssertProblemAsync(text, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.TextTooLong);
        await WorkItemScenario.AssertProblemAsync(description, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.DescriptionTooLong);
        Assert.Equal(HttpStatusCode.BadRequest, type.StatusCode);
        await scenario.AssertUnchangedAsync();

        static object Copy(string type = "constraint", string text = "Text", string description = "")
            => new { type, previousBoundaryIds = Array.Empty<Guid>(), text, description, sourceDocumentId = (Guid?)null };
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static async Task<DeletedProjectBoundaryModel> DeleteAsync(BoundaryScenario scenario, string text)
        => await WorkItemScenario.ReadAsync<DeletedProjectBoundaryModel>(await scenario.SendAsync(HttpMethod.Delete, $"/{scenario[text].Id}"));

    // The answer of the delete is sent back as it is
    private static async Task<RestoredProjectBoundaryModel> RestoreAsync(BoundaryScenario scenario, DeletedProjectBoundaryModel deleted)
        => await WorkItemScenario.ReadAsync<RestoredProjectBoundaryModel>(await scenario.SendAsync(HttpMethod.Post, "/restore", deleted));
}

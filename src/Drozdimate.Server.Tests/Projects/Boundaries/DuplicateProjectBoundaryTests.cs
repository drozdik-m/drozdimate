using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>POST /api/projects/{projectId}/boundaries/{boundaryId}/duplicate</c> (contracts/http-api.md of feature 011, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DuplicateProjectBoundaryTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_copy_is_stored_after_the_original_with_everything_it_has()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        var original = scenario["A"];

        // Act
        var copy = await ReadAsync(await DuplicateAsync(scenario, "A"));

        // Assert
        Assert.Equal(
            (ProjectBoundaryTypeModel.Constraint, 2, "A", "Why A", (Guid?)scenario.Document("Brief").Id),
            (copy.Type, copy.Position, copy.Text, copy.Description, copy.SourceDocumentId));
        Assert.NotEqual(original.Id, copy.Id);
        Assert.NotEqual(original.ConcurrencyToken, copy.Version);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "A", "A", "B");
        await scenario.AssertTextsAsync(BoundaryType.Assumption, "C");
        var stored = await scenario.ReadStoredAsync(copy.Id);
        Assert.Equal((2, "Why A", copy.SourceDocumentId, copy.Version), (stored.Position, stored.Description.Value, stored.SourceDocumentId, stored.ConcurrencyToken));
    }

    [Theory]
    [InlineData("A", 2)]
    [InlineData("B", 3)]
    [InlineData("C", 4)]
    public async Task A_copy_without_details_takes_the_next_place(string text, int position)
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Of(BoundaryType.Exclusion, "A", "B", "C"));

        // Act
        var copy = await ReadAsync(await DuplicateAsync(scenario, text));

        // Assert
        Assert.Equal((position, text, string.Empty, null), (copy.Position, copy.Text, copy.Description, copy.SourceDocumentId));
        await scenario.AssertTextsAsync(BoundaryType.Exclusion, [.. new[] { "A", "B", "C", text }.Order()]);
    }

    [Fact]
    public async Task The_longest_values_and_an_outdated_source_are_copied()
    {
        // Arrange
        var text = new string('t', ProjectBoundaryLimits.TextMaxLength);
        var description = new string('d', ProjectBoundaryLimits.DescriptionMaxLength);
        await using var scenario = await BoundaryScenario.CreateAsync(
            _data,
            [new(BoundaryType.Constraint, text, description, "Brief")],
            (project, me) => project.MarkDocument(project.Documents!.Single().Id, ProjectDocumentState.Outdated, me, ProjectTestData.DocumentsAddedAt));

        // Act
        var copy = await ReadAsync(await DuplicateAsync(scenario, text));

        // Assert
        var stored = await scenario.ReadStoredAsync(copy.Id);
        Assert.Equal((text, description, scenario.Document("Brief").Id), (stored.Text.Value, stored.Description.Value, stored.SourceDocumentId));
    }

    [Fact]
    public async Task Changing_and_deleting_the_copy_leaves_the_original_alone()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        var copy = await ReadAsync(await DuplicateAsync(scenario, "A"));

        // Act
        var changed = await scenario.SendAsync(HttpMethod.Put, $"/{copy.Id}/text", new { text = "Changed", version = copy.Version });
        var deleted = await scenario.SendAsync(HttpMethod.Delete, $"/{copy.Id}");

        // Assert
        Assert.Equal((HttpStatusCode.OK, HttpStatusCode.OK), (changed.StatusCode, deleted.StatusCode));
        var before = scenario["A"];
        var after = await scenario.ReadStoredAsync(before.Id);
        Assert.Equal(
            (before.Position, before.Text, before.Description, before.SourceDocumentId, before.ConcurrencyToken),
            (after.Position, after.Text, after.Description, after.SourceDocumentId, after.ConcurrencyToken));
    }

    [Fact]
    public async Task An_edit_that_started_before_the_copy_is_not_refused()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        await ReadAsync(await DuplicateAsync(scenario, "A"));

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/text", new { text = "Edited", version = scenario["A"].ConcurrencyToken });

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "Edited", "A", "B");
    }

    [Fact]
    public async Task The_copy_may_fill_the_project_and_one_more_is_refused()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(
            _data,
            [new(BoundaryType.Constraint, "A"), .. BoundaryScenario.Fillers(ProjectBoundaryLimits.MaxBoundaries - 2)]);

        // Act
        var last = await DuplicateAsync(scenario, "A");
        var full = await scenario.SnapshotAsync();
        var one = await DuplicateAsync(scenario, "A");

        // Assert
        Assert.Equal(HttpStatusCode.OK, last.StatusCode);
        await WorkItemScenario.AssertProblemAsync(one, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.LimitReached);
        Assert.Equal(full, await scenario.SnapshotAsync());
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "A", "A");
    }

    [Fact]
    public async Task An_unknown_boundary_and_one_of_another_project_get_404()
    {
        // Arrange: the member may change the other project too
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        var other = await ProjectTestData.CreateProjectWithBoundariesAsync(scenario.App, "Other", scenario.Me, new TestBoundary(BoundaryType.Constraint, "Foreign"));

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Post, $"/{Guid.NewGuid()}/duplicate");
        var foreign = await scenario.SendAsync(HttpMethod.Post, $"/{other.BoundaryList!.Boundaries.Single().Id}/duplicate");

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.NotFound), (unknown.StatusCode, foreign.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task Two_copies_made_at_the_same_moment_are_both_stored_without_a_gap()
    {
        // Arrange: the other copy is stored between loading and saving this one
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => DuplicateAsync(scenario, "A"));

        // Act
        var response = await DuplicateAsync(scenario, "A", app);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "A", "A", "A", "B");
    }

    [Fact]
    public async Task A_source_deleted_at_the_same_moment_is_left_out_of_the_copy()
    {
        // Arrange: the document is deleted between loading and saving the copy
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.DeleteDocumentAsync("Brief"));

        // Act
        var copy = await ReadAsync(await DuplicateAsync(scenario, "A", app));

        // Assert
        Assert.Null(copy.SourceDocumentId);
        Assert.Null((await scenario.ReadStoredAsync(copy.Id)).SourceDocumentId);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "A", "A", "B");
    }

    [Fact]
    public async Task The_copy_has_the_own_module_with_a_version_of_its_own()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryScenario.Of(BoundaryType.Exclusion, "A"), (project, _) => ProjectTestData.Assign(project, "M1", "A"));

        // Act
        var copy = await ReadAsync(await DuplicateAsync(scenario, "A"));

        // Assert
        Assert.Equal(scenario.Module("M1"), copy.ModuleId);
        Assert.NotEqual(scenario["A"].ModuleConcurrencyToken, copy.ModuleVersion);
        Assert.Equal(copy.ModuleVersion, (await scenario.ReadStoredAsync(copy.Id)).ModuleConcurrencyToken);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> DuplicateAsync(BoundaryScenario scenario, string text, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Post, $"/{scenario[text].Id}/duplicate", app: app);

    private static Task<ProjectBoundaryModel> ReadAsync(HttpResponseMessage response) => WorkItemScenario.ReadAsync<ProjectBoundaryModel>(response);
}

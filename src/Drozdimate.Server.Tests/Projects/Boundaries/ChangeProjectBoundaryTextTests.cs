using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>PUT /api/projects/{projectId}/boundaries/{boundaryId}/text</c> (contracts/http-api.md of feature 010, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class ChangeProjectBoundaryTextTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_text_is_replaced_and_everything_else_stays()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        var before = scenario["A"];

        // Act
        var changed = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await ChangeAsync(scenario, before, " Changed\ntext "));

        // Assert
        Assert.Equal(
            (before.Id, ProjectBoundaryTypeModel.Constraint, 1, "Changed text", "Why A", before.SourceDocumentId),
            (changed.Id, changed.Type, changed.Position, changed.Text, changed.Description, changed.SourceDocumentId));
        Assert.NotEqual(before.ConcurrencyToken, changed.Version);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "Changed text", "B");
        Assert.Equal(changed.Version, (await scenario.ReadStoredAsync(before.Id)).ConcurrencyToken);
    }

    [Fact]
    public async Task The_longest_text_is_stored()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        var longest = new string('t', ProjectBoundaryLimits.TextMaxLength);

        // Act
        await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await ChangeAsync(scenario, scenario["B"], longest));

        // Assert
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "A", longest);
    }

    [Fact]
    public async Task A_text_edited_while_the_boundary_moved_is_stored_in_the_new_place()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/type", new { type = "exclusion" }));

        // Act
        var changed = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await ChangeAsync(scenario, scenario["A"], "Changed"));

        // Assert
        Assert.Equal(ProjectBoundaryTypeModel.Exclusion, changed.Type);
        await scenario.AssertTextsAsync(BoundaryType.Exclusion, "Changed");
    }

    [Fact]
    public async Task A_text_edited_while_the_source_was_deleted_is_stored()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        Assert.Equal(HttpStatusCode.OK, (await scenario.DeleteDocumentAsync("Brief")).StatusCode);

        // Act
        var changed = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await ChangeAsync(scenario, scenario["A"], "Changed"));

        // Assert
        Assert.Null(changed.SourceDocumentId);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "Changed", "B");
    }

    [Theory]
    [InlineData(" ", ProjectBoundaryErrorCodes.TextEmpty)]
    [InlineData(null, ProjectBoundaryErrorCodes.TextTooLong)]
    public async Task An_invalid_text_is_refused_under_its_field(string? text, string code)
    {
        // Arrange: null stands for a text that is one character too long
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);

        // Act
        var response = await ChangeAsync(scenario, scenario["A"], text ?? new string('t', ProjectBoundaryLimits.TextMaxLength + 1));

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, problem.Code);
        Assert.Contains("text", problem.Errors.Keys, StringComparer.OrdinalIgnoreCase);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_old_version_is_refused_and_the_newer_text_stays()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);
        await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await ChangeAsync(scenario, scenario["A"], "First"));

        // Act
        var response = await ChangeAsync(scenario, scenario["A"], "Second");

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectBoundaryErrorCodes.BoundaryChanged);
        await scenario.AssertTextsAsync(BoundaryType.Constraint, "First", "B");
    }

    [Fact]
    public async Task An_unknown_boundary_gets_404_and_an_empty_version_400()
    {
        // Arrange
        await using var scenario = await BoundaryScenario.CreateAsync(_data, BoundaryActions.Samples);

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/text", new { text = "Changed", version = Guid.NewGuid() });
        var noVersion = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/text", new { text = "Changed", version = Guid.Empty });

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, noVersion.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> ChangeAsync(BoundaryScenario scenario, ProjectBoundary boundary, string text)
        => scenario.SendAsync(HttpMethod.Put, $"/{boundary.Id}/text", new { text, version = boundary.ConcurrencyToken });
}

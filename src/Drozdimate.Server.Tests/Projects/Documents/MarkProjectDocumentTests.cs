using System.Net;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// <c>PUT /api/projects/{projectId}/documents/{documentId}/state</c> (contracts/http-api.md of feature 009, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class MarkProjectDocumentTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("current", "outdated")]
    [InlineData("outdated", "current")]
    public async Task The_state_is_stored_and_the_version_of_the_texts_stays(string before, string after)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(
            _data,
            ["Brief"],
            (project, me) => project.MarkDocument(project.Documents!.Single().Id, ProjectDocumentState.FromName(before).Value, me, ProjectTestData.DocumentsAddedAt));
        var brief = scenario["Brief"];

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}/state", new { state = after });

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(response);
        Assert.Equal((Enum.Parse<ProjectDocumentStateModel>(after, ignoreCase: true), brief.ConcurrencyToken), (model.State, model.Version));
        Assert.Equal((scenario.Time.GetUtcNow(), DocumentScenario.MyName), (model.LastChangedAt, model.LastChangedBy));

        var stored = await scenario.ReadStoredAsync();
        var document = stored.Documents!.Single();
        Assert.Equal((after, brief.ConcurrencyToken, scenario.Time.GetUtcNow()), (document.State.Name.Key, document.ConcurrencyToken, document.LastChange.At));
        Assert.Equal(scenario.Project.DocumentsConcurrencyToken, stored.DocumentsConcurrencyToken);
    }

    [Fact]
    public async Task The_same_state_changes_nothing_not_even_the_last_change()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var brief = scenario["Brief"];

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}/state", new { state = "current" });

        // Assert
        Assert.Equal(ProjectTestData.DocumentsAddedAt, (await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(response)).LastChangedAt);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_mark_during_a_save_of_the_texts_is_stored_like_the_texts()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var brief = scenario["Brief"];

        // Act
        var responses = await Task.WhenAll(
            scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}", DocumentScenario.Save(brief.ConcurrencyToken, "Saved", content: "New")),
            scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}/state", new { state = "outdated" }));

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.OK, e.StatusCode));
        var stored = await scenario.ReadStoredAsync(brief.Id);
        Assert.Equal(("Saved", "New", ProjectDocumentState.Outdated), (stored.Name.Value, stored.Content!.Text.Value, stored.State));
    }

    [Fact]
    public async Task A_missing_or_unknown_state_gets_400()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var brief = scenario["Brief"];

        // Act
        var responses = new[]
        {
            await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}/state", new { }),
            await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}/state", new { state = "draft" }),
            await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}/state", new { state = 1 }),
            await scenario.SendAsync(HttpMethod.Put, $"/{brief.Id}/state", new { state = "1" }),
        };

        // Assert
        Assert.All(responses, e => Assert.Equal(HttpStatusCode.BadRequest, e.StatusCode));
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_unknown_document_gets_404()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/state", new { state = "outdated" });

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}

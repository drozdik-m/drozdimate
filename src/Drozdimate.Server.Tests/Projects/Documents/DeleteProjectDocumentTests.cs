using System.Net;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// <c>DELETE /api/projects/{projectId}/documents/{documentId}</c> (contracts/http-api.md of feature 009, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class DeleteProjectDocumentTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task The_document_and_its_content_are_gone_and_the_gap_is_closed()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A", "B", "C");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["B"].Id}?version={scenario["B"].ConcurrencyToken}");

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentsModel>(response);
        Assert.Equal([("A", 1), ("C", 2)], model.Items.Select(e => (e.Name, e.Position)));
        Assert.NotEqual(scenario.Project.DocumentsConcurrencyToken, model.Version);
        await scenario.AssertOrderAsync("A", "C");
        Assert.Equal(0, await ProjectTestData.CountContentsAsync(scenario.App, [scenario["B"].Id]));
    }

    [Fact]
    public async Task The_only_document_can_be_deleted()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}?version={scenario["A"].ConcurrencyToken}");

        // Assert
        Assert.Empty((await WorkItemScenario.ReadAsync<ProjectDocumentsModel>(response)).Items);
        await scenario.AssertOrderAsync();
    }

    [Fact]
    public async Task A_mark_and_a_move_by_others_do_not_refuse_the_deletion()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A", "B");
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/state", new { state = "outdated" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/position", new { position = 2, version = scenario.Project.DocumentsConcurrencyToken })).StatusCode);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}?version={scenario["A"].ConcurrencyToken}");

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertOrderAsync("B");
    }

    [Fact]
    public async Task Texts_saved_by_someone_else_are_not_deleted()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A");
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}", DocumentScenario.Save(scenario["A"].ConcurrencyToken, "Changed"))).StatusCode);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}?version={scenario["A"].ConcurrencyToken}");

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectDocumentErrorCodes.DocumentChanged);
        await scenario.AssertOrderAsync("Changed");
    }

    [Fact]
    public async Task A_missing_version_gets_400()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}");

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_second_deletion_gets_404()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A", "B");
        var first = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}?version={scenario["A"].ConcurrencyToken}");
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["A"].Id}?version={scenario["A"].ConcurrencyToken}");

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertOrderAsync("B");
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}

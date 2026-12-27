using System.Net;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// <c>PUT /api/projects/{projectId}/documents/{documentId}/position</c> (contracts/http-api.md of feature 009, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class MoveProjectDocumentTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("D", 1, new[] { "D", "A", "B", "C" })]
    [InlineData("A", 4, new[] { "B", "C", "D", "A" })]
    [InlineData("A", 3, new[] { "B", "C", "A", "D" })]
    public async Task The_documents_in_between_shift_and_nothing_else_changes(string name, int position, string[] expected)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A", "B", "C", "D");
        var document = scenario[name];

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{document.Id}/position", new { position, version = scenario.Project.DocumentsConcurrencyToken });

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentsModel>(response);
        Assert.Equal(expected, model.Items.Select(e => e.Name));
        Assert.NotEqual(scenario.Project.DocumentsConcurrencyToken, model.Version);
        Assert.All(model.Items, e => Assert.Equal((ProjectTestData.DocumentsAddedAt, scenario[e.Name].ConcurrencyToken), (e.LastChangedAt, e.Version)));

        await scenario.AssertOrderAsync(expected);
        Assert.Equal(model.Version, (await scenario.ReadStoredAsync()).DocumentsConcurrencyToken);
    }

    [Fact]
    public async Task The_same_place_changes_nothing()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A", "B");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["B"].Id}/position", new { position = 2, version = scenario.Project.DocumentsConcurrencyToken });

        // Assert
        Assert.Equal(scenario.Project.DocumentsConcurrencyToken, (await WorkItemScenario.ReadAsync<ProjectDocumentsModel>(response)).Version);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task Texts_and_marks_saved_meanwhile_do_not_refuse_the_move()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A", "B");
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}", DocumentScenario.Save(scenario["A"].ConcurrencyToken, "A2"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/state", new { state = "outdated" })).StatusCode);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/position", new { position = 2, version = scenario.Project.DocumentsConcurrencyToken });

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        await scenario.AssertOrderAsync("B", "A2");
    }

    [Theory]
    [InlineData(0)]
    [InlineData(3)]
    [InlineData(51)]
    public async Task A_position_outside_the_list_gets_400(int position)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A", "B");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/position", new { position, version = scenario.Project.DocumentsConcurrencyToken });

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectDocumentErrorCodes.PositionOutOfRange);
        await scenario.AssertUnchangedAsync();
    }

    [Theory]
    [InlineData("add", new[] { "A", "B", "C", "D" })]
    [InlineData("delete", new[] { "A", "B" })]
    [InlineData("move", new[] { "C", "A", "B" })]
    public async Task A_list_changed_since_then_gets_409(string action, string[] expected)
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A", "B", "C");
        var change = action switch
        {
            "add" => await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("D")),
            "delete" => await scenario.SendAsync(HttpMethod.Delete, $"/{scenario["C"].Id}?version={scenario["C"].ConcurrencyToken}"),
            _ => await scenario.SendAsync(HttpMethod.Put, $"/{scenario["C"].Id}/position", new { position = 1, version = scenario.Project.DocumentsConcurrencyToken }),
        };
        Assert.Equal(HttpStatusCode.OK, change.StatusCode);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/position", new { position = 2, version = scenario.Project.DocumentsConcurrencyToken });

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.Conflict, ProjectDocumentErrorCodes.DocumentsChanged);
        await scenario.AssertOrderAsync(expected);
    }

    [Fact]
    public async Task Of_two_moves_at_once_one_is_refused()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A", "B", "C");

        // Act
        var responses = await Task.WhenAll(
            scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/position", new { position = 3, version = scenario.Project.DocumentsConcurrencyToken }),
            scenario.SendAsync(HttpMethod.Put, $"/{scenario["C"].Id}/position", new { position = 1, version = scenario.Project.DocumentsConcurrencyToken }));

        // Assert
        var stored = Assert.Single(responses, e => e.StatusCode == HttpStatusCode.OK);
        await WorkItemScenario.AssertProblemAsync(responses.Single(e => e != stored), HttpStatusCode.Conflict, ProjectDocumentErrorCodes.DocumentsChanged);
        await scenario.AssertOrderAsync([.. (await WorkItemScenario.ReadAsync<ProjectDocumentsModel>(stored)).Items.Select(e => e.Name)]);
    }

    [Fact]
    public async Task An_unknown_document_gets_404()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "A");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/position", new { position = 1, version = scenario.Project.DocumentsConcurrencyToken });

        // Assert
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}

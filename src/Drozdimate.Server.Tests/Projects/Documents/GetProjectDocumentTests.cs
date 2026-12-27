using System.Net;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Server.Tests.Projects.WorkItems;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// <c>GET /api/projects/{projectId}/documents/{documentId}</c> (contracts/http-api.md of feature 009, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectDocumentTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Reads_all_values_of_one_document()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief", "Glossary");
        var glossary = scenario["Glossary"];

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, $"/{glossary.Id}");

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentModel>(response);
        Assert.Equal(
            (glossary.Id, "Glossary", glossary.ShortDescription.Value, glossary.Origin.Value, glossary.Content!.Text.Value),
            (model.Id, model.Name, model.ShortDescription, model.Origin, model.Content));
        Assert.Equal((ProjectDocumentStateModel.Current, 2, glossary.ConcurrencyToken), (model.State, model.Position, model.Version));
        Assert.Equal((ProjectTestData.DocumentsAddedAt, DocumentScenario.MyName), (model.LastChangedAt, model.LastChangedBy));
    }

    [Fact]
    public async Task Reads_an_empty_and_the_longest_content()
    {
        // Arrange
        var content = string.Concat(Enumerable.Repeat("Žluťoučký kůň\r\n", 20_000))[..ProjectDocumentLimits.ContentMaxLength];
        await using var scenario = await DocumentScenario.CreateAsync(_data);
        var empty = await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("Empty")));
        var full = await WorkItemScenario.ReadAsync<ProjectDocumentListModel>(await scenario.SendAsync(HttpMethod.Post, string.Empty, DocumentScenario.Texts("Full", content: content)));

        // Act
        var emptyModel = await WorkItemScenario.ReadAsync<ProjectDocumentModel>(await scenario.SendAsync(HttpMethod.Get, $"/{empty.Id}"));
        var fullModel = await WorkItemScenario.ReadAsync<ProjectDocumentModel>(await scenario.SendAsync(HttpMethod.Get, $"/{full.Id}"));

        // Assert
        Assert.Equal((string.Empty, string.Empty, string.Empty), (emptyModel.ShortDescription, emptyModel.Origin, emptyModel.Content));
        Assert.True(content == fullModel.Content, "The longest content changed on its way.");
    }

    [Fact]
    public async Task An_unknown_document_and_one_of_another_project_get_404()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, "Brief");
        var other = await ProjectTestData.CreateProjectWithDocumentsAsync(scenario.App, "Other", scenario.Me, ("Theirs", ProjectDocumentState.Current));

        // Act
        var unknown = await scenario.SendAsync(HttpMethod.Get, $"/{Guid.NewGuid()}");
        var foreign = await scenario.SendAsync(HttpMethod.Get, $"/{other.Documents!.Single().Id}");

        // Assert
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.NotFound), (unknown.StatusCode, foreign.StatusCode));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}

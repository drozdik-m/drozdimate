using System.Net;
using Drozdimate.Business.Api.Projects.Documents;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Server.Tests.Projects.WorkItems;
using Drozdimate.Server.Tests.Users;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// <c>GET /api/projects/{projectId}/documents</c> (contracts/http-api.md of feature 009, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class GetProjectDocumentsTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Fact]
    public async Task Lists_the_documents_in_their_order_with_all_values_but_the_content()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(
            _data,
            ["Requirements v1", "Glossary", "Brief"],
            (project, me) =>
            {
                var documents = project.Documents!.ToList();
                project.MarkDocument(documents[0].Id, ProjectDocumentState.Outdated, me, ProjectTestData.DocumentsAddedAt);
                project.MoveDocument(documents[2].Id, 1, project.DocumentsConcurrencyToken);
            });

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentsModel>(response);
        Assert.Equal(scenario.Project.DocumentsConcurrencyToken, model.Version);
        Assert.Equal(
            [("Brief", 1, ProjectDocumentStateModel.Current), ("Requirements v1", 2, ProjectDocumentStateModel.Outdated), ("Glossary", 3, ProjectDocumentStateModel.Current)],
            model.Items.Select(e => (e.Name, e.Position, e.State)));

        var brief = scenario["Brief"];
        var item = model.Items[0];
        Assert.Equal((brief.Id, brief.ShortDescription.Value, brief.Origin.Value, brief.ConcurrencyToken), (item.Id, item.ShortDescription, item.Origin, item.Version));
        Assert.Equal((ProjectTestData.DocumentsAddedAt, DocumentScenario.MyName), (item.LastChangedAt, item.LastChangedBy));

        var json = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.DoesNotContain("\"content\"", json, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("\"state\":\"outdated\"", json, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_project_without_documents_has_an_empty_list()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        Assert.Empty((await WorkItemScenario.ReadAsync<ProjectDocumentsModel>(response)).Items);
    }

    [Fact]
    public async Task Lists_a_full_project()
    {
        // Arrange
        await using var scenario = await DocumentScenario.CreateAsync(_data, [.. Enumerable.Range(1, ProjectDocumentLimits.MaxDocuments).Select(i => $"Document {i}")]);

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentsModel>(response);
        Assert.Equal(Enumerable.Range(1, ProjectDocumentLimits.MaxDocuments).Select(i => (i, $"Document {i}")), model.Items.Select(e => (e.Position, e.Name)));
    }

    [Fact]
    public async Task Names_the_last_member_by_display_name_or_email_as_it_is_now()
    {
        // Arrange
        var subject = UserTestData.NewSubject();
        var nameless = UserTestData.NewSubject();
        var renamed = await _data.SignInAsync(subject, "Old name");
        var other = await _data.SignInAsync(nameless, displayName: null);
        await using var scenario = await DocumentScenario.CreateAsync(
            _data,
            ["Mine"],
            (project, _) =>
            {
                project.AddDocument(ProjectTestData.DocumentDefinition("Renamed member"), renamed, ProjectTestData.DocumentsAddedAt);
                project.AddDocument(ProjectTestData.DocumentDefinition("Member without a name"), other, ProjectTestData.DocumentsAddedAt);
            });
        await _data.SignInAsync(subject, "New name");

        // Act
        var response = await scenario.SendAsync(HttpMethod.Get, string.Empty);

        // Assert
        var model = await WorkItemScenario.ReadAsync<ProjectDocumentsModel>(response);
        Assert.Equal([DocumentScenario.MyName, "New name", ProjectTestData.EmailOf(nameless)], model.Items.Select(e => e.LastChangedBy));
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();
}

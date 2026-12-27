using System.Net;
using Drozdimate.Business.Api.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// <c>PUT /api/projects/{projectId}/boundaries/{boundaryId}/source</c> (contracts/http-api.md of feature 010, test matrix).
/// </summary>
/// <param name="testOutputHelper">The test output.</param>
public sealed class SetProjectBoundarySourceTests(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    private readonly ProjectTestData _data = new(testOutputHelper);

    [Theory]
    [InlineData("B", "Brief")]
    [InlineData("A", "Old notes")]
    [InlineData("A", null)]
    public async Task A_source_is_set_replaced_and_removed(string text, string? source)
    {
        // Arrange: "A" comes from "Brief", "B" from nowhere, and "Old notes" is outdated
        await using var scenario = await CreateAsync();
        var expected = source is null ? (Guid?)null : scenario.Document(source).Id;

        // Act
        var model = await WorkItemScenario.ReadAsync<ProjectBoundaryModel>(await SetAsync(scenario, text, expected));

        // Assert
        Assert.Equal((expected, text, scenario[text].Description.Value), (model.SourceDocumentId, model.Text, model.Description));
        Assert.NotEqual(scenario[text].ConcurrencyToken, model.Version);
        var stored = await scenario.ReadStoredAsync(model.Id);
        Assert.Equal((expected, model.Version), (stored.SourceDocumentId, stored.ConcurrencyToken));
    }

    [Fact]
    public async Task A_document_of_another_project_and_an_unknown_one_are_refused()
    {
        // Arrange: the member may read the other project too
        await using var scenario = await CreateAsync();
        var other = await ProjectTestData.CreateProjectWithDocumentsAsync(scenario.App, "Other", scenario.Me, ("Foreign", ProjectDocumentState.Current));

        // Act
        var foreign = await SetAsync(scenario, "B", other.Documents!.Single().Id);
        var unknown = await SetAsync(scenario, "B", Guid.NewGuid());

        // Assert
        await WorkItemScenario.AssertProblemAsync(foreign, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.SourceNotFound);
        await WorkItemScenario.AssertProblemAsync(unknown, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.SourceNotFound);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task A_forgotten_property_does_not_remove_the_source()
    {
        // Arrange
        await using var scenario = await CreateAsync();

        // Act
        var response = await scenario.SendAsync(HttpMethod.Put, $"/{scenario["A"].Id}/source", new { version = scenario["A"].ConcurrencyToken });

        // Assert
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await scenario.AssertUnchangedAsync();
    }

    [Fact]
    public async Task An_old_version_gets_409_and_an_unknown_boundary_404()
    {
        // Arrange
        await using var scenario = await CreateAsync();
        Assert.Equal(HttpStatusCode.OK, (await SetAsync(scenario, "A", null)).StatusCode);

        // Act
        var old = await SetAsync(scenario, "A", scenario.Document("Old notes").Id);
        var unknown = await scenario.SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/source", new { sourceDocumentId = (Guid?)null, version = Guid.NewGuid() });

        // Assert
        await WorkItemScenario.AssertProblemAsync(old, HttpStatusCode.Conflict, ProjectBoundaryErrorCodes.BoundaryChanged);
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Null((await scenario.ReadStoredAsync(scenario["A"].Id)).SourceDocumentId);
    }

    [Fact]
    public async Task A_document_deleted_while_it_is_chosen_is_refused()
    {
        // Arrange: the document is deleted between loading and saving the choice
        await using var scenario = await CreateAsync();
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => scenario.DeleteDocumentAsync("Old notes"));

        // Act
        var response = await SetAsync(scenario, "B", scenario.Document("Old notes").Id, app);

        // Assert
        await WorkItemScenario.AssertProblemAsync(response, HttpStatusCode.BadRequest, ProjectBoundaryErrorCodes.SourceNotFound);
        Assert.Null((await scenario.ReadStoredAsync(scenario["B"].Id)).SourceDocumentId);
    }

    [Fact]
    public async Task A_document_chosen_while_it_is_deleted_is_removed_again()
    {
        // Arrange: no boundary has the document as its source until the delete has loaded everything
        await using var scenario = await CreateAsync();
        var document = scenario.Document("Old notes");
        await using var app = RaceInterceptor.AppWithRace(testOutputHelper, scenario.Me, () => SetAsync(scenario, "B", document.Id));

        // Act
        var response = await ProjectTestData.ClientOf(app).DeleteAsync($"/api/projects/{scenario.Project.Id}/documents/{document.Id}?version={document.ConcurrencyToken}", TestContext.Current.CancellationToken);

        // Assert
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Null((await scenario.ReadStoredAsync(scenario["B"].Id)).SourceDocumentId);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => _data.DisposeAsync();

    private static Task<HttpResponseMessage> SetAsync(BoundaryScenario scenario, string text, Guid? sourceDocumentId, TestedApp<Program>? app = null)
        => scenario.SendAsync(HttpMethod.Put, $"/{scenario[text].Id}/source", new { sourceDocumentId, version = scenario[text].ConcurrencyToken }, app: app);

    private Task<BoundaryScenario> CreateAsync()
        => BoundaryScenario.CreateAsync(
            _data,
            BoundaryActions.Samples,
            (project, me) =>
            {
                var old = project.AddDocument(ProjectTestData.DocumentDefinition("Old notes"), me, ProjectTestData.DocumentsAddedAt);
                project.MarkDocument(old.Id, ProjectDocumentState.Outdated, me, ProjectTestData.DocumentsAddedAt);
            });
}

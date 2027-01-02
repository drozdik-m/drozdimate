using System.Net.Http.Json;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Boundaries;

/// <summary>
/// A signed-in member and their stored project "Garden" with boundaries, the documents these come from, and the modules "M1" and "M2", which nothing has.
/// </summary>
internal sealed class BoundaryScenario : IAsyncDisposable
{
    private BoundaryScenario(TestedApp<Program> app, Guid me, Project project)
    {
        App = app;
        Me = me;
        Project = project;
    }

    public TestedApp<Program> App { get; }

    public Guid Me { get; }

    /// <summary>
    /// Gets the project as it was first stored; requests do not change this instance.
    /// </summary>
    public Project Project { get; }

    public ProjectBoundary this[string text] => ListOf(Project).Boundaries.Single(e => e.Text.Value == text);

    /// <summary>
    /// Stores the project.
    /// </summary>
    /// <param name="data">The test data that removes the project again.</param>
    /// <param name="boundaries">The boundaries, each type in its order.</param>
    /// <param name="arrange">Further changes through the domain, before the project is stored. It gets the project and the member.</param>
    /// <returns>The scenario; the caller disposes it.</returns>
    public static async Task<BoundaryScenario> CreateAsync(ProjectTestData data, TestBoundary[] boundaries, Action<Project, Guid>? arrange = null)
    {
        var me = await data.CreateUserAsync();
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), me);
        ProjectTestData.AddBoundaries(project, me, boundaries);
        ProjectTestData.AddModules(project, "M1", "M2");
        arrange?.Invoke(project, me);

        var app = data.AppFor(me);
        await ProjectTestData.StoreAsync(app, project);
        return new BoundaryScenario(app, me, project);
    }

    /// <summary>
    /// Boundaries of one type with these texts and nothing else.
    /// </summary>
    /// <param name="type">The type.</param>
    /// <param name="texts">The texts.</param>
    /// <returns>The boundaries.</returns>
    public static TestBoundary[] Of(BoundaryType type, params IEnumerable<string> texts) => [.. texts.Select(e => new TestBoundary(type, e))];

    /// <summary>
    /// Exclusions that fill a project.
    /// </summary>
    /// <param name="count">The number of boundaries.</param>
    /// <returns>Boundaries with different texts.</returns>
    public static TestBoundary[] Fillers(int count) => Of(BoundaryType.Exclusion, Enumerable.Range(1, count).Select(i => $"Filler {i}"));

    /// <summary>
    /// Sends a request to the boundary endpoints of the project, by default as the member and with a new idempotency key.
    /// </summary>
    /// <param name="method">The method.</param>
    /// <param name="subPath">The path below <c>/boundaries</c>.</param>
    /// <param name="body">The body, if any.</param>
    /// <param name="key">The value of the header; empty to leave the header out.</param>
    /// <param name="app">Another app, such as one of another person.</param>
    /// <param name="csrf">Whether to send the CSRF header.</param>
    /// <returns>The answer.</returns>
    public async Task<HttpResponseMessage> SendAsync(HttpMethod method, string subPath, object? body = null, string? key = null, TestedApp<Program>? app = null, bool csrf = true)
    {
        using var request = new HttpRequestMessage(method, $"/api/projects/{Project.Id}/boundaries{subPath}")
        {
            Content = body is not null ? JsonContent.Create(body) : null,
        };
        if (key != string.Empty)
        {
            request.Headers.Add(IdempotencyKeyHeader.Name, key ?? Guid.NewGuid().ToString());
        }

        return await ProjectTestData.ClientOf(app ?? App, csrf).SendAsync(request, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Finds a module as it was first stored.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The id.</returns>
    public Guid Module(string name) => ProjectTestData.ModuleOf(Project, name).Id;

    /// <summary>
    /// Assigns a boundary to a module.
    /// </summary>
    /// <param name="text">The text of the boundary.</param>
    /// <param name="moduleId">The module, or <see langword="null"/> for none.</param>
    /// <param name="version">The version of the module the person saw; by default the one the project was stored with.</param>
    /// <param name="app">Another app, such as one with a race.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> AssignAsync(string text, Guid? moduleId, Guid? version = null, TestedApp<Program>? app = null)
        => SendAsync(HttpMethod.Put, $"/{this[text].Id}/module", new { moduleId, version = version ?? this[text].ModuleConcurrencyToken }, app: app);

    /// <summary>
    /// Deletes a module that one boundary has, as a member would.
    /// </summary>
    /// <param name="name">The name of the module.</param>
    /// <param name="count">The number of entries the member agreed to.</param>
    /// <returns>The answer.</returns>
    public async Task<HttpResponseMessage> DeleteModuleAsync(string name, int count = 1)
    {
        using var request = new HttpRequestMessage(HttpMethod.Delete, $"/api/projects/{Project.Id}/modules/{Module(name)}?workItems=0&risks=0&boundaries={count}");
        request.Headers.Add(IdempotencyKeyHeader.Name, Guid.NewGuid().ToString());
        return await ProjectTestData.ClientOf(App).SendAsync(request, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Deletes a document of the project, as a member would.
    /// </summary>
    /// <param name="name">The name of the document.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> DeleteDocumentAsync(string name)
    {
        var document = Document(name);
        return ProjectTestData.ClientOf(App).DeleteAsync($"/api/projects/{Project.Id}/documents/{document.Id}?version={document.ConcurrencyToken}", TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Finds a document as it was first stored.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The document.</returns>
    public ProjectDocument Document(string name)
        => Project.Documents?.Single(e => e.Name.Value == name) ?? throw new InvalidOperationException("Not loaded.");

    /// <summary>
    /// Reads the list as stored now, untracked.
    /// </summary>
    /// <returns>The list.</returns>
    public async Task<BoundaryList> ReadStoredAsync()
        => ListOf(await ProjectTestData.FindProjectWithBoundariesAsync(App, Project.Id) ?? throw new InvalidOperationException("The project is gone."));

    /// <summary>
    /// Reads one boundary as stored now, untracked.
    /// </summary>
    /// <param name="id">The id of the boundary.</param>
    /// <returns>The boundary.</returns>
    public async Task<ProjectBoundary> ReadStoredAsync(Guid id) => (await ReadStoredAsync()).Boundaries.Single(e => e.Id == id);

    /// <summary>
    /// Asserts the stored texts of a type in their order, and that no type has a gap in its positions.
    /// </summary>
    /// <param name="type">The type.</param>
    /// <param name="texts">The expected texts.</param>
    /// <returns>A task.</returns>
    public async Task AssertTextsAsync(BoundaryType type, params string[] texts)
    {
        var boundaries = (await ReadStoredAsync()).Boundaries.ToList();
        Assert.Equal(texts, boundaries.Where(e => e.Type == type).Select(e => e.Text.Value));
        Assert.All(boundaries.GroupBy(e => e.Type), group => Assert.Equal(Enumerable.Range(1, group.Count()), group.Select(e => e.Position)));
    }

    /// <summary>
    /// Describes the stored list with all values and versions, to compare it before and after a request.
    /// </summary>
    /// <returns>One line for the list and one per boundary.</returns>
    public async Task<IReadOnlyList<string>> SnapshotAsync() => Describe(await ReadStoredAsync());

    /// <summary>
    /// Asserts that no request changed the list or a boundary since the project was stored.
    /// </summary>
    /// <returns>A task.</returns>
    public async Task AssertUnchangedAsync() => Assert.Equal(Describe(ListOf(Project)), await SnapshotAsync());

    /// <inheritdoc />
    public ValueTask DisposeAsync() => App.DisposeAsync();

    private static BoundaryList ListOf(Project project) => project.BoundaryList ?? throw new InvalidOperationException("Not loaded.");

    private static IReadOnlyList<string> Describe(BoundaryList list) =>
    [
        $"list {list.ConcurrencyToken}",
        .. list.Boundaries.Select(e => $"{e.Id} {e.Type.Name.Key} {e.Position} {e.Text.Value} | {e.Description.Value} | {e.SourceDocumentId} {e.ConcurrencyToken} | {e.ModuleId} {e.ModuleConcurrencyToken}"),
    ];
}

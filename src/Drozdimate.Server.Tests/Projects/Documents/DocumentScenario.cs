using System.Net.Http.Json;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Server.Idempotency;
using Drozdimate.Server.Tests.Users;
using MartinDrozdik.DDD.Testing;
using Microsoft.Extensions.Time.Testing;

namespace Drozdimate.Server.Tests.Projects.Documents;

/// <summary>
/// A signed-in member and their stored project "Garden" with documents, and a clock that stands still.
/// </summary>
internal sealed class DocumentScenario : IAsyncDisposable
{
    /// <summary>
    /// The display name of the member.
    /// </summary>
    public const string MyName = "Jana Example";

    private readonly ProjectTestData _data;

    private DocumentScenario(ProjectTestData data, TestedApp<Program> app, FakeTimeProvider time, Guid me, Project project)
    {
        _data = data;
        App = app;
        Time = time;
        Me = me;
        Project = project;
    }

    public TestedApp<Program> App { get; }

    /// <summary>
    /// Gets the clock of the server. It starts at the current time, long after <see cref="ProjectTestData.DocumentsAddedAt"/>.
    /// </summary>
    public FakeTimeProvider Time { get; }

    public Guid Me { get; }

    /// <summary>
    /// Gets the project as it was first stored; requests do not change this instance.
    /// </summary>
    public Project Project { get; }

    public ProjectDocument this[string name] => DocumentsOf(Project).Single(e => e.Name.Value == name);

    /// <summary>
    /// Stores the project with current documents.
    /// </summary>
    /// <param name="data">The test data that removes the project again.</param>
    /// <param name="names">The names of the documents, in their order. The other texts are derived from the name.</param>
    /// <returns>The scenario; the caller disposes it.</returns>
    public static Task<DocumentScenario> CreateAsync(ProjectTestData data, params string[] names) => CreateAsync(data, names, arrange: null);

    /// <summary>
    /// Stores the project with current documents and further changes.
    /// </summary>
    /// <param name="data">The test data that removes the project again.</param>
    /// <param name="names">The names of the documents, in their order. The other texts are derived from the name.</param>
    /// <param name="arrange">Changes through the domain, before the project is stored. It gets the project and the member.</param>
    /// <returns>The scenario; the caller disposes it.</returns>
    public static async Task<DocumentScenario> CreateAsync(ProjectTestData data, string[] names, Action<Project, Guid>? arrange)
    {
        var me = await data.SignInAsync(UserTestData.NewSubject(), MyName);
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), me);
        foreach (var name in names)
        {
            project.AddDocument(ProjectTestData.DocumentDefinition(name), me, ProjectTestData.DocumentsAddedAt);
        }

        arrange?.Invoke(project, me);

        var time = new FakeTimeProvider(DateTimeOffset.UtcNow);
        var app = data.AppFor(me, time);
        await ProjectTestData.StoreAsync(app, project);
        return new DocumentScenario(data, app, time, me, project);
    }

    /// <summary>
    /// The four texts of a request that adds a document.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <param name="shortDescription">The short description.</param>
    /// <param name="origin">The origin.</param>
    /// <param name="content">The content.</param>
    /// <returns>The body.</returns>
    public static object Texts(string name, string shortDescription = "", string origin = "", string content = "") => new { name, shortDescription, origin, content };

    /// <summary>
    /// The body of a request that saves a document.
    /// </summary>
    /// <param name="version">The version the texts were edited from.</param>
    /// <param name="name">The name.</param>
    /// <param name="shortDescription">The short description.</param>
    /// <param name="origin">The origin.</param>
    /// <param name="content">The content.</param>
    /// <returns>The body.</returns>
    public static object Save(Guid version, string name, string shortDescription = "", string origin = "", string content = "") => new { name, shortDescription, origin, content, version };

    /// <summary>
    /// An app signed in as another member, with the same clock.
    /// </summary>
    /// <param name="userId">The member.</param>
    /// <returns>The app; the caller disposes it.</returns>
    public TestedApp<Program> AppOf(Guid userId) => _data.AppFor(userId, Time);

    /// <summary>
    /// Sends a request to the document endpoints of the project, by default as the member and with a new idempotency key.
    /// </summary>
    /// <param name="method">The method.</param>
    /// <param name="subPath">The path below <c>/documents</c>.</param>
    /// <param name="body">The body, if any.</param>
    /// <param name="key">The value of the header; empty to leave the header out.</param>
    /// <param name="app">Another app, such as one of another person.</param>
    /// <param name="csrf">Whether to send the CSRF header.</param>
    /// <returns>The answer.</returns>
    public async Task<HttpResponseMessage> SendAsync(HttpMethod method, string subPath, object? body = null, string? key = null, TestedApp<Program>? app = null, bool csrf = true)
    {
        using var request = new HttpRequestMessage(method, $"/api/projects/{Project.Id}/documents{subPath}")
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
    /// Reads the project as stored now, with its documents and their contents.
    /// </summary>
    /// <returns>The project.</returns>
    public async Task<Project> ReadStoredAsync()
        => await ProjectTestData.FindProjectWithDocumentsAsync(App, Project.Id) ?? throw new InvalidOperationException("The project is gone.");

    /// <summary>
    /// Reads one document as stored now, with its content.
    /// </summary>
    /// <param name="id">The id of the document.</param>
    /// <returns>The document.</returns>
    public async Task<ProjectDocument> ReadStoredAsync(Guid id) => DocumentsOf(await ReadStoredAsync()).Single(e => e.Id == id);

    /// <summary>
    /// Asserts the names of the stored documents in their order, and that their positions have no gaps.
    /// </summary>
    /// <param name="names">The names.</param>
    /// <returns>A task.</returns>
    public async Task AssertOrderAsync(params string[] names)
    {
        var documents = DocumentsOf(await ReadStoredAsync());
        Assert.Equal(names, documents.Select(e => e.Name.Value));
        Assert.Equal(Enumerable.Range(1, names.Length), documents.Select(e => e.Position));
    }

    /// <summary>
    /// Asserts that no request changed anything about the documents since the project was stored.
    /// </summary>
    /// <returns>A task.</returns>
    public async Task AssertUnchangedAsync()
    {
        var stored = await ReadStoredAsync();
        Assert.Equal(Project.DocumentsConcurrencyToken, stored.DocumentsConcurrencyToken);
        Assert.Equal(DocumentsOf(Project).Select(ValuesOf), DocumentsOf(stored).Select(ValuesOf));

        static object ValuesOf(ProjectDocument e)
            => (e.Id, e.Name.Value, e.ShortDescription.Value, e.Origin.Value, e.Content?.Text.Value, e.State.Name.Key, e.Position, e.LastChange.At, e.LastChange.UserId, e.ConcurrencyToken);
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => App.DisposeAsync();

    private static List<ProjectDocument> DocumentsOf(Project project) => project.Documents?.ToList() ?? throw new InvalidOperationException("Not loaded.");
}

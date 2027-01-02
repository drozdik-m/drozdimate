using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects.Risks;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Server.Idempotency;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Enumerations;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Risks;

/// <summary>
/// A signed-in member and their stored project "Garden" with risks and what they can link to: the work items "Plan" (with "Draw" below) and "Build",
/// the boundaries "Runs in Azure" and "No native app", and the modules "M1" and "M2", which nothing has.
/// </summary>
internal sealed class RiskScenario : IAsyncDisposable
{
    private RiskScenario(TestedApp<Program> app, Guid me, Project project)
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

    public ProjectRisk this[string text] => ListOf(Project).Risks.Single(e => e.Text.Value == text);

    /// <summary>
    /// Stores the project.
    /// </summary>
    /// <param name="data">The test data that removes the project again.</param>
    /// <param name="risks">The risks in their order.</param>
    /// <param name="arrange">Further changes through the domain, before the project is stored.</param>
    /// <param name="me">The member, for a second project of the same person.</param>
    /// <returns>The scenario; the caller disposes it.</returns>
    public static async Task<RiskScenario> CreateAsync(ProjectTestData data, TestRisk[] risks, Action<Project>? arrange = null, Guid? me = null)
    {
        var memberId = me ?? await data.CreateUserAsync();
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), memberId);
        project.SetUpAreas([new ProjectAreaDefinition(ProjectAreaName.CreateOrThrow("Design"), ProjectAreaDescription.Empty, WorkloadShare.CreateOrThrow(100))]);
        var area = project.Areas.Single().Id;
        var plan = project.AddWorkItem(area, null, WorkItemName.CreateOrThrow("Plan"));
        project.AddWorkItem(area, plan.Id, WorkItemName.CreateOrThrow("Draw"));
        project.AddWorkItem(area, null, WorkItemName.CreateOrThrow("Build"));
        ProjectTestData.AddBoundaries(project, memberId, new TestBoundary(BoundaryType.Constraint, "Runs in Azure"), new TestBoundary(BoundaryType.Exclusion, "No native app"));
        ProjectTestData.AddRisks(project, risks);
        ProjectTestData.AddModules(project, "M1", "M2");
        arrange?.Invoke(project);

        var app = data.AppFor(memberId);
        await ProjectTestData.StoreAsync(app, project);
        return new RiskScenario(app, memberId, project);
    }

    /// <summary>
    /// Risks with these texts and nothing else.
    /// </summary>
    /// <param name="texts">The texts.</param>
    /// <returns>The risks.</returns>
    public static TestRisk[] Of(params IEnumerable<string> texts) => [.. texts.Select(e => new TestRisk(e))];

    /// <summary>
    /// Risks that fill a project.
    /// </summary>
    /// <param name="count">The number of risks.</param>
    /// <returns>Risks with different texts.</returns>
    public static TestRisk[] Fillers(int count) => Of(Enumerable.Range(1, count).Select(i => $"Filler {i}"));

    /// <summary>
    /// Finds a work item as it was first stored.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The id.</returns>
    public Guid WorkItem(string name) => Project.WorkBreakdown?.Items.Single(e => e.Name.Value == name).Id ?? throw new InvalidOperationException("Not loaded.");

    /// <summary>
    /// Finds a boundary as it was first stored.
    /// </summary>
    /// <param name="text">The text.</param>
    /// <returns>The id.</returns>
    public Guid Boundary(string text) => Project.BoundaryList?.Boundaries.Single(e => e.Text.Value == text).Id ?? throw new InvalidOperationException("Not loaded.");

    /// <summary>
    /// Finds a module as it was first stored.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The id.</returns>
    public Guid Module(string name) => ProjectTestData.ModuleOf(Project, name).Id;

    /// <summary>
    /// Assigns a risk to a module.
    /// </summary>
    /// <param name="text">The text of the risk.</param>
    /// <param name="moduleId">The module, or <see langword="null"/> for none.</param>
    /// <param name="version">The version of the module the person saw; by default the one the project was stored with.</param>
    /// <param name="app">Another app, such as one with a race.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> AssignAsync(string text, Guid? moduleId, Guid? version = null, TestedApp<Program>? app = null)
        => SendAsync(HttpMethod.Put, $"/{this[text].Id}/module", new { moduleId, version = version ?? this[text].ModuleConcurrencyToken }, app: app);

    /// <summary>
    /// Deletes a module that one risk has, as a member would.
    /// </summary>
    /// <param name="name">The name of the module.</param>
    /// <param name="count">The number of entries the member agreed to.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> DeleteModuleAsync(string name, int count = 1)
        => SendToProjectAsync(HttpMethod.Delete, $"/modules/{Module(name)}?workItems=0&risks={count}&boundaries=0");

    /// <summary>
    /// Sends a request to the risk endpoints of the project, by default as the member and with a new idempotency key.
    /// </summary>
    /// <param name="method">The method.</param>
    /// <param name="subPath">The path below <c>/risks</c>.</param>
    /// <param name="body">The body, if any.</param>
    /// <param name="key">The value of the header; empty to leave the header out.</param>
    /// <param name="app">Another app, such as one of another person.</param>
    /// <param name="csrf">Whether to send the CSRF header.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> SendAsync(HttpMethod method, string subPath, object? body = null, string? key = null, TestedApp<Program>? app = null, bool csrf = true)
        => SendToProjectAsync(method, $"/risks{subPath}", body, key, app, csrf);

    /// <summary>
    /// Sends a request below the project, by default as the member and with a new idempotency key.
    /// </summary>
    /// <param name="method">The method.</param>
    /// <param name="subPath">The path below the project.</param>
    /// <param name="body">The body, if any.</param>
    /// <param name="key">The value of the header; empty to leave the header out.</param>
    /// <param name="app">Another app, such as one of another person.</param>
    /// <param name="csrf">Whether to send the CSRF header.</param>
    /// <returns>The answer.</returns>
    public async Task<HttpResponseMessage> SendToProjectAsync(HttpMethod method, string subPath, object? body = null, string? key = null, TestedApp<Program>? app = null, bool csrf = true)
    {
        using var request = new HttpRequestMessage(method, $"/api/projects/{Project.Id}{subPath}")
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
    /// Replaces one value of a risk, based on the version the project was stored with.
    /// </summary>
    /// <param name="text">The text of the risk.</param>
    /// <param name="subPath">The path below the risk, such as <c>rating</c>.</param>
    /// <param name="property">The name of the value in the body.</param>
    /// <param name="value">The value.</param>
    /// <param name="app">Another app, such as one with a race.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> PutAsync(string text, string subPath, string property, object? value, TestedApp<Program>? app = null)
        => SendAsync(HttpMethod.Put, $"/{this[text].Id}/{subPath}", BodyOf(property, value, this[text].ConcurrencyToken), app: app);

    /// <summary>
    /// Asserts what holds for every value that is replaced: an old version, an unknown risk and a body without the value are refused, and nothing is stored.
    /// </summary>
    /// <param name="subPath">The path below the risk.</param>
    /// <param name="property">The name of the value in the body.</param>
    /// <param name="value">A valid value.</param>
    /// <returns>A task.</returns>
    public async Task AssertGuardedAsync(string subPath, string property, object value)
    {
        var risk = this["A"];
        var old = await SendAsync(HttpMethod.Put, $"/{risk.Id}/{subPath}", BodyOf(property, value, Guid.NewGuid()));
        var unknown = await SendAsync(HttpMethod.Put, $"/{Guid.NewGuid()}/{subPath}", BodyOf(property, value, risk.ConcurrencyToken));
        var missing = await SendAsync(HttpMethod.Put, $"/{risk.Id}/{subPath}", new { version = risk.ConcurrencyToken });

        await WorkItemScenario.AssertProblemAsync(old, HttpStatusCode.Conflict, ProjectRiskErrorCodes.RiskChanged);
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.BadRequest), (unknown.StatusCode, missing.StatusCode));
        await AssertUnchangedAsync();
    }

    /// <summary>
    /// Deletes a work item with everything below it, as a member would.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <param name="app">Another app, such as one with a race.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> DeleteWorkItemAsync(string name, TestedApp<Program>? app = null)
        => SendToProjectAsync(HttpMethod.Delete, $"/work-items/{WorkItem(name)}", app: app);

    /// <summary>
    /// Deletes a boundary, as a member would.
    /// </summary>
    /// <param name="text">The text.</param>
    /// <param name="app">Another app, such as one with a race.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> DeleteBoundaryAsync(string text, TestedApp<Program>? app = null)
        => SendToProjectAsync(HttpMethod.Delete, $"/boundaries/{Boundary(text)}", app: app);

    /// <summary>
    /// Reads the list as stored now, untracked.
    /// </summary>
    /// <returns>The list.</returns>
    public async Task<RiskList> ReadStoredAsync()
        => ListOf(await ProjectTestData.FindProjectWithRisksAsync(App, Project.Id) ?? throw new InvalidOperationException("The project is gone."));

    /// <summary>
    /// Reads one risk as stored now, untracked.
    /// </summary>
    /// <param name="id">The id of the risk.</param>
    /// <returns>The risk.</returns>
    public async Task<ProjectRisk> ReadStoredAsync(Guid id) => (await ReadStoredAsync()).Risks.Single(e => e.Id == id);

    /// <summary>
    /// Gets everything an answer says about a risk except its id, place and version, with the links turned back into names.
    /// </summary>
    /// <param name="model">The answer.</param>
    /// <returns>The values, comparable with the ones the project was created with.</returns>
    public TestRisk ContentOf(ProjectRiskModel model) => new(
        model.Text,
        model.Description,
        model.Rating is not null ? RiskRating.Create(RiskLikelihood.FromStructEnum(model.Rating.Likelihood), RiskImpact.FromStructEnum(model.Rating.Impact)) : null,
        model.ImpactMh,
        model.Response is not null ? RiskResponse.FromStructEnum(model.Response.Value) : null,
        model.ResponseNote,
        NameOfWorkItem(model.WorkItemId),
        TextOfBoundary(model.BoundaryId));

    /// <summary>
    /// Asserts that an answer is what is stored, and that the stored risks have these values in this order, without a gap in their positions.
    /// </summary>
    /// <param name="answer">The changed risk of the answer.</param>
    /// <param name="expected">The expected risks.</param>
    /// <returns>A task.</returns>
    public async Task AssertStoredAsync(ProjectRiskModel answer, params TestRisk[] expected)
    {
        await AssertStoredAsync(expected);
        var stored = await ReadStoredAsync(answer.Id);
        Assert.Equal(ContentOf(stored), ContentOf(answer));
        Assert.Equal((stored.Position, stored.ConcurrencyToken), (answer.Position, answer.Version));
    }

    /// <summary>
    /// Asserts that the stored risks have these values in this order, without a gap in their positions.
    /// </summary>
    /// <param name="expected">The expected risks.</param>
    /// <returns>A task.</returns>
    public async Task AssertStoredAsync(params TestRisk[] expected)
    {
        var risks = (await ReadStoredAsync()).Risks.ToList();
        Assert.Equal(expected, risks.Select(ContentOf));
        Assert.Equal(Enumerable.Range(1, risks.Count), risks.Select(e => e.Position));
    }

    /// <summary>
    /// Asserts the stored texts in their order, and that the positions have no gap.
    /// </summary>
    /// <param name="texts">The expected texts.</param>
    /// <returns>A task.</returns>
    public async Task AssertTextsAsync(params string[] texts)
    {
        var risks = (await ReadStoredAsync()).Risks.ToList();
        Assert.Equal(texts, risks.Select(e => e.Text.Value));
        Assert.Equal(Enumerable.Range(1, risks.Count), risks.Select(e => e.Position));
    }

    /// <summary>
    /// Asserts that every risk still has the version it was first stored with, so nobody's edit is refused.
    /// </summary>
    /// <returns>A task.</returns>
    public async Task AssertVersionsAsync()
        => Assert.Equal(ListOf(Project).Risks.Select(e => (e.Id, e.ConcurrencyToken)), (await ReadStoredAsync()).Risks.Select(e => (e.Id, e.ConcurrencyToken)));

    /// <summary>
    /// Describes the stored list with all values and versions, to compare it before and after a request.
    /// </summary>
    /// <returns>One line for the list and one per risk.</returns>
    public async Task<IReadOnlyList<string>> SnapshotAsync() => Describe(await ReadStoredAsync());

    /// <summary>
    /// Asserts that no request changed the list or a risk since the project was stored.
    /// </summary>
    /// <returns>A task.</returns>
    public async Task AssertUnchangedAsync() => Assert.Equal(Describe(ListOf(Project)), await SnapshotAsync());

    /// <summary>
    /// Asserts a change that is refused for the value of one field.
    /// </summary>
    /// <param name="response">The answer.</param>
    /// <param name="code">The expected code.</param>
    /// <param name="field">The field the message is under.</param>
    /// <returns>A task.</returns>
    public async Task AssertRefusedAsync(HttpResponseMessage response, string code, string field)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await ProjectTestData.ReadProblemAsync(response);
        Assert.Equal(code, problem.Code);
        Assert.Contains(field, problem.Errors.Keys, StringComparer.OrdinalIgnoreCase);
        await AssertUnchangedAsync();
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => App.DisposeAsync();

    private static Dictionary<string, object?> BodyOf(string property, object? value, Guid version) => new() { [property] = value, ["version"] = version };

    private static RiskList ListOf(Project project) => project.RiskList ?? throw new InvalidOperationException("Not loaded.");

    // The numbers without trailing zeros, which the database adds
    private static IReadOnlyList<string> Describe(RiskList list) =>
    [
        $"list {list.ConcurrencyToken}",
        .. list.Risks.Select(e =>
            $"{e.Id} {e.Position} {e.Text.Value} | {e.Description.Value} | {e.Rating?.Likelihood.Name.Key} {e.Rating?.Impact.Name.Key} {e.ImpactMh?.Value:0.##} "
            + $"{e.Response?.Name.Key} | {e.ResponseNote.Value} | {e.WorkItemId} {e.BoundaryId} {e.ConcurrencyToken} | {e.ModuleId} {e.ModuleConcurrencyToken}"),
    ];

    private TestRisk ContentOf(ProjectRisk risk) => new(
        risk.Text.Value,
        risk.Description.Value,
        risk.Rating,
        risk.ImpactMh?.Value,
        risk.Response,
        risk.ResponseNote.Value,
        NameOfWorkItem(risk.WorkItemId),
        TextOfBoundary(risk.BoundaryId));

    private string? NameOfWorkItem(Guid? id) => id is not null ? Project.WorkBreakdown?.Items.Single(e => e.Id == id).Name.Value : null;

    private string? TextOfBoundary(Guid? id) => id is not null ? Project.BoundaryList?.Boundaries.Single(e => e.Id == id).Text.Value : null;
}

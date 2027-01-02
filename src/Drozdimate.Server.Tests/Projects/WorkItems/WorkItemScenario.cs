using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects.WorkItems;

/// <summary>
/// A signed-in member and their stored project with two areas, "Design" and "Build", whose work items are written and read as indented text.
/// </summary>
/// <remarks>
/// Each level is indented by one space: <c>["A", " A1", "B"]</c>.
/// </remarks>
internal sealed class WorkItemScenario : IAsyncDisposable
{
    private WorkItemScenario(TestedApp<Program> app, Guid me, Project project)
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

    public Guid Design => Project.Areas.First().Id;

    public Guid Build => Project.Areas.Last().Id;

    public ProjectWorkItem this[string name] => BreakdownOf(Project).Items.Single(e => e.Name.Value == name);

    /// <summary>
    /// Stores the project.
    /// </summary>
    /// <param name="data">The test data that removes the project again.</param>
    /// <param name="design">The indented names of the items in the first area.</param>
    /// <param name="build">The indented names of the items in the second area.</param>
    /// <param name="arrange">Further changes through the domain, before the project is stored.</param>
    /// <returns>The scenario; the caller disposes it.</returns>
    public static async Task<WorkItemScenario> CreateAsync(ProjectTestData data, string[] design, string[]? build = null, Action<Project>? arrange = null)
    {
        var me = await data.CreateUserAsync();
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), me);
        project.SetUpAreas([Area("Design"), Area("Build")]);
        AddAll(project, project.Areas.First().Id, design);
        AddAll(project, project.Areas.Last().Id, build ?? []);
        arrange?.Invoke(project);

        var app = data.AppFor(me);
        await ProjectTestData.StoreAsync(app, project);
        return new WorkItemScenario(app, me, project);
    }

    /// <summary>
    /// Stores a project with "A" (A1, A2), "B" and estimates: A keeps its own from the time before it had children, A1 has one, A2 and B have none.
    /// </summary>
    /// <param name="data">The test data that removes the project again.</param>
    /// <returns>The scenario; the caller disposes it.</returns>
    public static Task<WorkItemScenario> CreateWithEstimatesAsync(ProjectTestData data)
    {
        return CreateAsync(data, ["A"], arrange: Estimate);

        static void Estimate(Project project)
        {
            ProjectTestData.EstimateItem(project, "A", 10, 20, 30);
            var design = project.Areas.First().Id;
            var parent = project.AddWorkItem(design, BreakdownOf(project).Items[0].Id, WorkItemName.CreateOrThrow("A1")).ParentWorkItemId;
            project.AddWorkItem(design, parent, WorkItemName.CreateOrThrow("A2"));
            project.AddWorkItem(design, null, WorkItemName.CreateOrThrow("B"));
            ProjectTestData.EstimateItem(project, "A1", 1, 2.5m, 6);
        }
    }

    /// <summary>
    /// Names of items that fill a project.
    /// </summary>
    /// <param name="count">The number of names.</param>
    /// <returns>Different names of top-level items.</returns>
    public static string[] Fillers(int count) => [.. Enumerable.Range(1, count).Select(i => $"Filler {i}")];

    /// <summary>
    /// Names of a chain of items, each under the previous one: "L1", " L2", and so on.
    /// </summary>
    /// <param name="levels">The length of the chain.</param>
    /// <returns>The indented names.</returns>
    public static string[] Chain(int levels) => [.. Enumerable.Range(1, levels).Select(i => new string(' ', i - 1) + $"L{i}")];

    /// <summary>
    /// Reads a successful answer.
    /// </summary>
    /// <typeparam name="T">The type of the answer.</typeparam>
    /// <param name="response">The answer.</param>
    /// <returns>The body.</returns>
    public static async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        var body = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        Assert.True(response.StatusCode == HttpStatusCode.OK, $"{response.StatusCode}: {body}");
        var value = await response.Content.ReadFromJsonAsync<T>(TestContext.Current.CancellationToken);
        Assert.NotNull(value);
        return value;
    }

    /// <summary>
    /// Asserts a refused request.
    /// </summary>
    /// <param name="response">The answer.</param>
    /// <param name="status">The expected status.</param>
    /// <param name="code">The expected code.</param>
    /// <returns>A task.</returns>
    public static async Task AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal(code, (await ProjectTestData.ReadProblemAsync(response)).Code);
    }

    /// <summary>
    /// Sends a request to the work item endpoints of the project, by default as the member and with a new idempotency key.
    /// </summary>
    /// <param name="method">The method.</param>
    /// <param name="subPath">The path below <c>/work-items</c>.</param>
    /// <param name="body">The body, if any.</param>
    /// <param name="key">The value of the header; empty to leave the header out.</param>
    /// <param name="app">Another app, such as one of another person.</param>
    /// <param name="csrf">Whether to send the CSRF header.</param>
    /// <returns>The answer.</returns>
    public async Task<HttpResponseMessage> SendAsync(HttpMethod method, string subPath, object? body = null, string? key = null, TestedApp<Program>? app = null, bool csrf = true)
    {
        using var request = new HttpRequestMessage(method, $"/api/projects/{Project.Id}/work-items{subPath}")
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
    /// Reads the breakdown as stored now, untracked.
    /// </summary>
    /// <returns>The breakdown.</returns>
    public async Task<WorkBreakdown> ReadStoredAsync()
        => BreakdownOf(await App.GetScopedService<AppDomainContext>().AllProjects()
            .AsNoTracking()
            .AsSplitQuery()
            .Include(e => e.WorkBreakdown)
            .SingleAsync(e => e.Id == Project.Id, TestContext.Current.CancellationToken));

    /// <summary>
    /// Asserts the stored tree of the Design area.
    /// </summary>
    /// <param name="expected">The indented names.</param>
    /// <returns>A task.</returns>
    public Task AssertDesignAsync(params string[] expected) => AssertTreeAsync(Design, expected);

    /// <summary>
    /// Asserts the stored tree of an area, and that its positions have no gaps.
    /// </summary>
    /// <param name="areaId">The area.</param>
    /// <param name="expected">The indented names.</param>
    /// <returns>A task.</returns>
    public async Task AssertTreeAsync(Guid areaId, params string[] expected)
    {
        var breakdown = await ReadStoredAsync();
        Assert.Equal(expected, Lines(null, string.Empty));
        Assert.All(
            breakdown.Items.GroupBy(e => (e.AreaId, e.ParentWorkItemId)),
            siblings => Assert.Equal(Enumerable.Range(1, siblings.Count()), siblings.Select(e => e.Position).Order()));

        IEnumerable<string> Lines(Guid? parentId, string indent)
            => breakdown.Items
                .Where(e => e.AreaId == areaId && e.ParentWorkItemId == parentId)
                .OrderBy(e => e.Position)
                .SelectMany(e => Lines(e.Id, indent + " ").Prepend(indent + e.Name.Value));
    }

    /// <summary>
    /// Reads the estimates as stored now, as optimistic / most likely / pessimistic.
    /// </summary>
    /// <param name="ids">The items.</param>
    /// <returns>The numbers in the order of the items, or <see langword="null"/> for an item without an estimate.</returns>
    public async Task<IEnumerable<(decimal Optimistic, decimal MostLikely, decimal Pessimistic)?>> ReadEstimatesAsync(params IEnumerable<Guid> ids)
    {
        var items = (await ReadStoredAsync()).Items.ToDictionary(e => e.Id);
        return [.. ids.Select(id => NumbersOf(items[id].Estimate))];

        static (decimal, decimal, decimal)? NumbersOf(ThreePointEstimate? estimate)
            => estimate is null ? null : (estimate.Optimistic.Value, estimate.MostLikely.Value, estimate.Pessimistic.Value);
    }

    /// <summary>
    /// Finds a module as it was first stored.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The id.</returns>
    public Guid Module(string name) => ProjectTestData.ModuleOf(Project, name).Id;

    /// <summary>
    /// Assigns an item to a module, by default based on the version the project was stored with.
    /// </summary>
    /// <param name="item">The name of the item.</param>
    /// <param name="moduleId">The module, or <see langword="null"/> for none.</param>
    /// <param name="version">The version of the module the member saw.</param>
    /// <param name="app">Another app, such as one with a race.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> AssignAsync(string item, Guid? moduleId, Guid? version = null, TestedApp<Program>? app = null)
        => SendAsync(HttpMethod.Put, $"/{this[item].Id}/module", new { moduleId, version = version ?? this[item].ModuleConcurrencyToken }, app: app);

    /// <summary>
    /// Asserts the own modules of all items that have one, as <c>A: M1</c>, ordered by the name of the item.
    /// </summary>
    /// <param name="expected">The expected lines.</param>
    /// <returns>A task.</returns>
    public async Task AssertOwnModulesAsync(params string[] expected)
    {
        var project = await ProjectTestData.FindProjectWithModulesAsync(App, Project.Id);
        Assert.NotNull(project?.VariantPlan);
        var names = project.VariantPlan.Modules.ToDictionary(e => e.Id, e => e.Name.Value);
        Assert.Equal(
            expected,
            (project.WorkBreakdown?.Items ?? []).Where(e => e.ModuleId is not null).Select(e => $"{e.Name.Value}: {names[e.ModuleId.GetValueOrDefault()]}").Order(StringComparer.Ordinal));
    }

    /// <summary>
    /// Describes the changes of an answer by the names the project was stored with, as <c>A: M1 > M2</c>.
    /// </summary>
    /// <param name="changes">The changes.</param>
    /// <returns>One line per change, with <c>-</c> for no module.</returns>
    public IEnumerable<string> Describe(IEnumerable<WorkItemModuleChangeModel> changes)
    {
        return changes.Select(e => $"{BreakdownOf(Project).Items.Single(item => item.Id == e.WorkItemId).Name.Value}: {NameOf(e.PreviousModuleId)} > {NameOf(e.ModuleId)}");

        string NameOf(Guid? id) => id is null ? "-" : Project.VariantPlan?.Modules.Single(module => module.Id == id).Name.Value ?? throw new InvalidOperationException("Not loaded.");
    }

    /// <summary>
    /// Asserts that no request changed the breakdown, an item, an estimate or an own module since the project was stored.
    /// </summary>
    /// <returns>A task.</returns>
    public async Task AssertUnchangedAsync()
    {
        var stored = await ReadStoredAsync();
        Assert.Equal(BreakdownOf(Project).ConcurrencyToken, stored.ConcurrencyToken);
        Assert.Equal(
            BreakdownOf(Project).Items.Select(e => (e.Id, e.ConcurrencyToken, e.EstimateConcurrencyToken, e.ModuleConcurrencyToken)).Order(),
            stored.Items.Select(e => (e.Id, e.ConcurrencyToken, e.EstimateConcurrencyToken, e.ModuleConcurrencyToken)).Order());
    }

    /// <inheritdoc />
    public ValueTask DisposeAsync() => App.DisposeAsync();

    private static WorkBreakdown BreakdownOf(Project project) => project.WorkBreakdown ?? throw new InvalidOperationException("Not loaded.");

    private static ProjectAreaDefinition Area(string name)
        => new(ProjectAreaName.CreateOrThrow(name), ProjectAreaDescription.Empty, WorkloadShare.CreateOrThrow(50));

    private static void AddAll(Project project, Guid areaId, string[] items)
    {
        var path = new List<Guid>();
        foreach (var item in items)
        {
            var depth = item.Length - item.TrimStart(' ').Length;
            path.RemoveRange(depth, path.Count - depth);
            path.Add(project.AddWorkItem(areaId, path.Count > 0 ? path[^1] : null, WorkItemName.CreateOrThrow(item)).Id);
        }
    }
}

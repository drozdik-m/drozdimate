using System.Net;
using System.Net.Http.Json;
using Drozdimate.Business.Api.Projects.Variants;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Server.Idempotency;
using Drozdimate.Server.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Enumerations;
using MartinDrozdik.DDD.Testing;

namespace Drozdimate.Server.Tests.Projects.Variants;

/// <summary>
/// A signed-in member and their stored project "Garden" with modules and what can have them: the work items "Plan" (with "Draw" and "Sketch" below) and "Build",
/// the risks "Storm" and "Delay", the second linked to "Build", and the boundary "No pool".
/// </summary>
internal sealed class VariantScenario : IAsyncDisposable
{
    private VariantScenario(TestedApp<Program> app, Guid me, Project project)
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

    public ProjectModule this[string module] => ProjectTestData.ModuleOf(Project, module);

    /// <summary>
    /// Stores the project.
    /// </summary>
    /// <param name="data">The test data that removes the project again.</param>
    /// <param name="modules">The names of the modules in their order.</param>
    /// <param name="arrange">Further changes through the domain, before the project is stored.</param>
    /// <returns>The scenario; the caller disposes it.</returns>
    public static async Task<VariantScenario> CreateAsync(ProjectTestData data, string[] modules, Action<Project>? arrange = null)
    {
        var me = await data.CreateUserAsync();
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), me);
        project.SetUpAreas([new ProjectAreaDefinition(ProjectAreaName.CreateOrThrow("Design"), ProjectAreaDescription.Empty, WorkloadShare.CreateOrThrow(100))]);
        var area = project.Areas.Single().Id;
        var plan = project.AddWorkItem(area, null, WorkItemName.CreateOrThrow("Plan"));
        project.AddWorkItem(area, plan.Id, WorkItemName.CreateOrThrow("Draw"));
        project.AddWorkItem(area, plan.Id, WorkItemName.CreateOrThrow("Sketch"));
        project.AddWorkItem(area, null, WorkItemName.CreateOrThrow("Build"));
        ProjectTestData.AddBoundaries(project, me, new TestBoundary(BoundaryType.Exclusion, "No pool"));
        ProjectTestData.AddRisks(project, new TestRisk("Storm"), new TestRisk("Delay", WorkItem: "Build"));
        ProjectTestData.AddModules(project, modules);
        arrange?.Invoke(project);

        var app = data.AppFor(me);
        await ProjectTestData.StoreAsync(app, project);
        return new VariantScenario(app, me, project);
    }

    /// <summary>
    /// Names of modules that fill a project.
    /// </summary>
    /// <param name="count">The number of names.</param>
    /// <returns>Different names.</returns>
    public static string[] Fillers(int count) => [.. Enumerable.Range(1, count).Select(i => $"Filler {i}")];

    /// <summary>
    /// Finds a work item as it was first stored.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The item.</returns>
    public ProjectWorkItem WorkItem(string name) => Project.WorkBreakdown?.Items.Single(e => e.Name.Value == name) ?? throw new InvalidOperationException("Not loaded.");

    /// <summary>
    /// Finds a variant as it was first stored.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The variant.</returns>
    public ProjectVariant Variant(string name) => Project.VariantPlan?.Variants.Single(e => e.Name.Value == name) ?? throw new InvalidOperationException("Not loaded.");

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
    public async Task<HttpResponseMessage> SendAsync(HttpMethod method, string subPath, object? body = null, string? key = null, TestedApp<Program>? app = null, bool csrf = true)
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
    /// Adds a module.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <param name="app">Another app, such as one with a race.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> AddModuleAsync(string name, TestedApp<Program>? app = null)
        => SendAsync(HttpMethod.Post, "/modules", new { name }, app: app);

    /// <summary>
    /// Replaces one value of a module, based on the version the project was stored with.
    /// </summary>
    /// <param name="module">The name of the module.</param>
    /// <param name="property">The name of the value, in the path and in the body.</param>
    /// <param name="value">The value.</param>
    /// <param name="app">Another app, such as one with a race.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> PutModuleAsync(string module, string property, object? value, TestedApp<Program>? app = null)
        => SendAsync(HttpMethod.Put, $"/modules/{this[module].Id}/{property}", BodyOf(property, value, this[module].ConcurrencyToken), app: app);

    /// <summary>
    /// Deletes a module.
    /// </summary>
    /// <param name="module">The name of the module.</param>
    /// <param name="counts">The query with the numbers the member agreed to.</param>
    /// <param name="app">Another app, such as one with a race.</param>
    /// <returns>The answer.</returns>
    public Task<HttpResponseMessage> DeleteModuleAsync(string module, string counts = "?workItems=0&risks=0&boundaries=0", TestedApp<Program>? app = null)
        => SendAsync(HttpMethod.Delete, $"/modules/{this[module].Id}{counts}", app: app);

    /// <summary>
    /// Asserts what holds for every value of a module that is replaced: an old version, an unknown module, a module of another project and a body without the value are refused, and nothing is stored.
    /// </summary>
    /// <param name="property">The name of the value, in the path and in the body.</param>
    /// <param name="value">A valid value.</param>
    /// <returns>A task.</returns>
    public async Task AssertGuardedAsync(string property, object value)
    {
        var module = Project.VariantPlan?.Modules.First() ?? throw new InvalidOperationException("Not loaded.");
        var foreign = await ProjectTestData.StoreForeignModuleAsync(App, Me);

        var old = await SendAsync(HttpMethod.Put, $"/modules/{module.Id}/{property}", BodyOf(property, value, Guid.NewGuid()));
        var unknown = await SendAsync(HttpMethod.Put, $"/modules/{Guid.NewGuid()}/{property}", BodyOf(property, value, module.ConcurrencyToken));
        var ofAnother = await SendAsync(HttpMethod.Put, $"/modules/{foreign.Id}/{property}", BodyOf(property, value, foreign.ConcurrencyToken));
        var missing = await SendAsync(HttpMethod.Put, $"/modules/{module.Id}/{property}", new { version = module.ConcurrencyToken });

        await WorkItemScenario.AssertProblemAsync(old, HttpStatusCode.Conflict, ProjectVariantErrorCodes.ModuleChanged);
        Assert.Equal((HttpStatusCode.NotFound, HttpStatusCode.NotFound, HttpStatusCode.BadRequest), (unknown.StatusCode, ofAnother.StatusCode, missing.StatusCode));
        await AssertUnchangedAsync();
    }

    /// <summary>
    /// Asserts a request that is refused and changes nothing.
    /// </summary>
    /// <param name="response">The answer.</param>
    /// <param name="status">The expected status.</param>
    /// <param name="code">The expected code.</param>
    /// <returns>A task.</returns>
    public async Task AssertRefusedAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        await WorkItemScenario.AssertProblemAsync(response, status, code);
        await AssertUnchangedAsync();
    }

    /// <summary>
    /// Reads the modules and variants as stored now, untracked.
    /// </summary>
    /// <returns>The modules and variants.</returns>
    public async Task<VariantPlan> ReadPlanAsync() => (await ReadStoredAsync()).VariantPlan ?? throw new InvalidOperationException("Not loaded.");

    /// <summary>
    /// Asserts the stored names of the modules in their order, and that the positions have no gap.
    /// </summary>
    /// <param name="names">The expected names.</param>
    /// <returns>A task.</returns>
    public async Task AssertModulesAsync(params string[] names)
    {
        var modules = (await ReadPlanAsync()).Modules.ToList();
        Assert.Equal(names, modules.Select(e => e.Name.Value));
        Assert.Equal(Enumerable.Range(1, modules.Count), modules.Select(e => e.Position));
    }

    /// <summary>
    /// Asserts the stored variants in their order with the names of their modules, and that the positions have no gap.
    /// </summary>
    /// <param name="variants">Each as its name, a colon and the names of its modules in their order, such as "Basic: M1 M2".</param>
    /// <returns>A task.</returns>
    public async Task AssertVariantsAsync(params string[] variants)
    {
        var plan = await ReadPlanAsync();
        Assert.Equal(variants, plan.Variants.Select(e => $"{e.Name.Value}: {string.Join(' ', plan.Modules.Where(module => e.ModuleIds.Contains(module.Id)).Select(module => module.Name.Value))}".TrimEnd()));
        Assert.Equal(Enumerable.Range(1, variants.Length), plan.Variants.Select(e => e.Position));
    }

    /// <summary>
    /// Asserts that an answer is what is stored.
    /// </summary>
    /// <param name="answer">The variant of the answer.</param>
    /// <returns>The stored variant.</returns>
    public async Task<ProjectVariant> AssertStoredAsync(ProjectVariantModel answer)
    {
        var plan = await ReadPlanAsync();
        var stored = plan.Variants.Single(e => e.Id == answer.Id);
        Assert.Equal((stored.Position, stored.Name.Value, stored.ConcurrencyToken), (answer.Position, answer.Name, answer.Version));
        Assert.Equal(plan.Modules.Select(e => e.Id).Where(stored.ModuleIds.Contains), answer.ModuleIds);
        return stored;
    }

    /// <summary>
    /// Asserts that an answer is what is stored.
    /// </summary>
    /// <param name="answer">The module of the answer.</param>
    /// <returns>The stored module.</returns>
    public async Task<ProjectModule> AssertStoredAsync(ProjectModuleModel answer)
    {
        var stored = (await ReadPlanAsync()).Modules.Single(e => e.Id == answer.Id);
        Assert.Equal(
            (stored.Position, stored.Name.Value, stored.Color.ToStructEnum<ModuleColorModel>(), stored.Description.Value, stored.ConcurrencyToken),
            (answer.Position, answer.Name, answer.Color, answer.Description, answer.Version));
        return stored;
    }

    /// <summary>
    /// Describes the stored modules, variants and entries with all values this feature adds, to compare them before and after a request.
    /// </summary>
    /// <returns>One line per stored thing.</returns>
    public async Task<IReadOnlyList<string>> SnapshotAsync() => Describe(await ReadStoredAsync());

    /// <summary>
    /// Asserts that no request changed a module, a variant or the own module of an entry since the project was stored.
    /// </summary>
    /// <returns>A task.</returns>
    public async Task AssertUnchangedAsync() => Assert.Equal(Describe(Project), await SnapshotAsync());

    /// <inheritdoc />
    public ValueTask DisposeAsync() => App.DisposeAsync();

    private static Dictionary<string, object?> BodyOf(string property, object? value, Guid version) => new() { [property] = value, ["version"] = version };

    private static IReadOnlyList<string> Describe(Project project)
    {
        var plan = project.VariantPlan ?? throw new InvalidOperationException("Not loaded.");
        return
        [
            $"plan {plan.ConcurrencyToken}",
            .. plan.Modules.Select(e => $"module {e.Id} {e.Position} {e.Name.Value} {e.Color.Name.Key} {e.Description.Value} {e.ConcurrencyToken}"),
            .. plan.Variants.Select(e => $"variant {e.Id} {e.Position} {e.Name.Value} {e.ConcurrencyToken} {string.Join(' ', e.ModuleIds.Order())}"),
            .. (project.WorkBreakdown?.Items ?? []).OrderBy(e => e.Id).Select(e => $"item {e.Id} {e.ModuleId} {e.ModuleConcurrencyToken}"),
            .. (project.RiskList?.Risks ?? []).Select(e => $"risk {e.Id} {e.ModuleId} {e.ModuleConcurrencyToken}"),
            .. (project.BoundaryList?.Boundaries ?? []).Select(e => $"boundary {e.Id} {e.ModuleId} {e.ModuleConcurrencyToken}"),
        ];
    }

    private async Task<Project> ReadStoredAsync()
        => await ProjectTestData.FindProjectWithModulesAsync(App, Project.Id) ?? throw new InvalidOperationException("The project is gone.");
}

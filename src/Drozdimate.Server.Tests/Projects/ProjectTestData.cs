using System.Text.Json;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Infrastructure;
using Drozdimate.Infrastructure.Databases;
using Drozdimate.Infrastructure.Idempotency;
using Drozdimate.Server.Authentication;
using Drozdimate.Server.Tests.Users;
using MartinDrozdik.DDD.Testing;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Time.Testing;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// Users and projects for one test class, removed from the Tests database when the class is done.
/// </summary>
/// <remarks>
/// Projects are deleted before their users, because a user who is still a member cannot be deleted.
/// That covers projects the tests create through the API too: their members are this instance's users.
/// </remarks>
/// <param name="testOutputHelper">The output of the test using the data.</param>
public sealed class ProjectTestData(ITestOutputHelper testOutputHelper) : IAsyncDisposable
{
    /// <summary>
    /// The time of the last change of documents this class stores, clearly before any test runs.
    /// </summary>
    public static readonly DateTimeOffset DocumentsAddedAt = new(2026, 1, 15, 8, 30, 0, TimeSpan.Zero);

    /// <summary>
    /// How often a deadlock victim tries again. Test classes run in parallel, so storing and cleaning up can deadlock each other.
    /// </summary>
    private const int DeadlockAttempts = 6;

    private readonly UserTestData _users = new(testOutputHelper);

    /// <summary>
    /// Stores a project whose members are <paramref name="creatorId"/> and <paramref name="otherMemberIds"/>.
    /// </summary>
    /// <remarks>
    /// No endpoint adds members yet, so shared projects are built here through the domain.
    /// </remarks>
    /// <param name="app">The app under test.</param>
    /// <param name="name">The project name.</param>
    /// <param name="creatorId">The first member.</param>
    /// <param name="otherMemberIds">Further members.</param>
    /// <returns>The stored project.</returns>
    public static async Task<Project> CreateProjectAsync(TestedApp<Program> app, string name, Guid creatorId, params Guid[] otherMemberIds)
    {
        ArgumentNullException.ThrowIfNull(app);
        ArgumentNullException.ThrowIfNull(otherMemberIds);

        var project = Project.Create(ProjectName.CreateOrThrow(name), creatorId);
        foreach (var memberId in otherMemberIds)
        {
            project.AddMember(memberId);
        }

        await StoreAsync(app, project);
        return project;
    }

    /// <summary>
    /// Stores a project of <paramref name="creatorId"/> with areas, set up through the domain as a template would.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="name">The project name.</param>
    /// <param name="creatorId">The only member.</param>
    /// <param name="areas">The areas' names and shares, in their order; descriptions are empty.</param>
    /// <returns>The stored project.</returns>
    public static async Task<Project> CreateProjectWithAreasAsync(TestedApp<Program> app, string name, Guid creatorId, params (string Name, int Share)[] areas)
    {
        ArgumentNullException.ThrowIfNull(app);
        ArgumentNullException.ThrowIfNull(areas);

        var project = Project.Create(ProjectName.CreateOrThrow(name), creatorId);
        project.SetUpAreas([.. areas.Select(e => new ProjectAreaDefinition(ProjectAreaName.CreateOrThrow(e.Name), ProjectAreaDescription.Empty, WorkloadShare.CreateOrThrow(e.Share)))]);

        await StoreAsync(app, project);
        return project;
    }

    /// <summary>
    /// Stores a project of <paramref name="creatorId"/> with documents, added through the domain as a member would.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="name">The project name.</param>
    /// <param name="creatorId">The only member, who also is the last person to change every document.</param>
    /// <param name="documents">The documents' names and states, in their order. The other texts are derived from the name.</param>
    /// <returns>The stored project.</returns>
    public static async Task<Project> CreateProjectWithDocumentsAsync(TestedApp<Program> app, string name, Guid creatorId, params (string Name, ProjectDocumentState State)[] documents)
    {
        ArgumentNullException.ThrowIfNull(app);
        ArgumentNullException.ThrowIfNull(documents);

        var project = Project.Create(ProjectName.CreateOrThrow(name), creatorId);
        foreach (var (documentName, state) in documents)
        {
            var document = project.AddDocument(DocumentDefinition(documentName), creatorId, DocumentsAddedAt);
            project.MarkDocument(document.Id, state, creatorId, DocumentsAddedAt);
        }

        await StoreAsync(app, project);
        return project;
    }

    /// <summary>
    /// Stores a project of <paramref name="creatorId"/> with boundaries, added through the domain as a member would.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="name">The project name.</param>
    /// <param name="creatorId">The only member.</param>
    /// <param name="boundaries">The boundaries. Each document they name as their source is added too.</param>
    /// <returns>The stored project.</returns>
    public static async Task<Project> CreateProjectWithBoundariesAsync(TestedApp<Program> app, string name, Guid creatorId, params TestBoundary[] boundaries)
    {
        ArgumentNullException.ThrowIfNull(app);

        var project = Project.Create(ProjectName.CreateOrThrow(name), creatorId);
        AddBoundaries(project, creatorId, boundaries);
        await StoreAsync(app, project);
        return project;
    }

    /// <summary>
    /// Adds boundaries to a project that is not stored yet, through the domain.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="memberId">The member who adds missing documents.</param>
    /// <param name="boundaries">The boundaries. A document they name as their source is added when the project does not have it.</param>
    public static void AddBoundaries(Project project, Guid memberId, params TestBoundary[] boundaries)
    {
        ArgumentNullException.ThrowIfNull(project);
        ArgumentNullException.ThrowIfNull(boundaries);

        foreach (var (type, text, description, source) in boundaries)
        {
            var boundary = project.AddBoundaries(type, [BoundaryText.CreateOrThrow(text)])[0];
            project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow(description), boundary.ConcurrencyToken);
            if (source is not null)
            {
                var document = project.Documents?.SingleOrDefault(e => e.Name.Value == source) ?? project.AddDocument(DocumentDefinition(source), memberId, DocumentsAddedAt);
                project.SetBoundarySource(boundary.Id, document.Id, boundary.ConcurrencyToken);
            }
        }
    }

    /// <summary>
    /// Stores a project of <paramref name="creatorId"/> with risks, added through the domain as a member would.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="name">The project name.</param>
    /// <param name="creatorId">The only member.</param>
    /// <param name="risks">The risks in their order, without links, because the project has nothing else.</param>
    /// <returns>The stored project.</returns>
    public static async Task<Project> CreateProjectWithRisksAsync(TestedApp<Program> app, string name, Guid creatorId, params TestRisk[] risks)
    {
        ArgumentNullException.ThrowIfNull(app);

        var project = Project.Create(ProjectName.CreateOrThrow(name), creatorId);
        AddRisks(project, risks);
        await StoreAsync(app, project);
        return project;
    }

    /// <summary>
    /// Adds risks to a project that is not stored yet, through the domain.
    /// </summary>
    /// <param name="project">The project. It already has the work items and boundaries the risks link to.</param>
    /// <param name="risks">The risks in their order.</param>
    public static void AddRisks(Project project, params TestRisk[] risks)
    {
        ArgumentNullException.ThrowIfNull(project);
        ArgumentNullException.ThrowIfNull(risks);

        var added = project.AddRisks([.. risks.Select(e => RiskText.CreateOrThrow(e.Text))]);
        foreach (var (risk, values) in added.Zip(risks))
        {
            project.DescribeRisk(risk.Id, RiskDescription.CreateOrThrow(values.Description), risk.ConcurrencyToken);
            project.RateRisk(risk.Id, values.Rating, risk.ConcurrencyToken);
            project.SetRiskImpactMh(risk.Id, values.ImpactMh is not null ? RiskImpactMh.CreateOrThrow(values.ImpactMh.Value) : null, risk.ConcurrencyToken);
            project.RespondToRisk(risk.Id, values.Response, risk.ConcurrencyToken);
            project.NoteRiskResponse(risk.Id, RiskResponseNote.CreateOrThrow(values.ResponseNote), risk.ConcurrencyToken);
            project.LinkRiskToWorkItem(risk.Id, values.WorkItem is not null ? project.WorkBreakdown?.Items.Single(e => e.Name.Value == values.WorkItem).Id : null, risk.ConcurrencyToken);
            project.LinkRiskToBoundary(risk.Id, values.Boundary is not null ? project.BoundaryList?.Boundaries.Single(e => e.Text.Value == values.Boundary).Id : null, risk.ConcurrencyToken);
        }
    }

    /// <summary>
    /// Adds modules to a project that is not stored yet, through the domain.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="names">The names in their order.</param>
    public static void AddModules(Project project, params string[] names)
    {
        ArgumentNullException.ThrowIfNull(project);
        ArgumentNullException.ThrowIfNull(names);
        Array.ForEach(names, e => project.AddModule(ModuleName.CreateOrThrow(e)));
    }

    /// <summary>
    /// Adds a variant to a project that is not stored yet, through the domain.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="name">The name.</param>
    /// <param name="modules">The names of the modules it contains.</param>
    public static void AddVariant(Project project, string name, params string[] modules)
    {
        ArgumentNullException.ThrowIfNull(project);
        ArgumentNullException.ThrowIfNull(modules);
        var variant = project.AddVariant(VariantName.CreateOrThrow(name));
        Array.ForEach(modules, e => project.IncludeModule(variant.Id, ModuleOf(project, e).Id, isIncluded: true));
    }

    /// <summary>
    /// Stores another project of the same person with one module, which no other project may use.
    /// </summary>
    /// <param name="app">Any app.</param>
    /// <param name="memberId">The member.</param>
    /// <returns>The module.</returns>
    public static async Task<ProjectModule> StoreForeignModuleAsync(TestedApp<Program> app, Guid memberId)
    {
        var project = Project.Create(ProjectName.CreateOrThrow("Other"), memberId);
        AddModules(project, "Foreign");
        await StoreAsync(app, project);
        return ModuleOf(project, "Foreign");
    }

    /// <summary>
    /// Gives work items, risks and boundaries of a project that is not stored yet their own module, through the domain.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="module">The name of the module.</param>
    /// <param name="entries">The names or texts of the entries.</param>
    public static void Assign(Project project, string module, params string[] entries)
    {
        ArgumentNullException.ThrowIfNull(project);
        ArgumentNullException.ThrowIfNull(entries);
        var moduleId = ModuleOf(project, module).Id;
        foreach (var entry in entries)
        {
            if (project.WorkBreakdown?.Items.SingleOrDefault(e => e.Name.Value == entry) is { } item)
            {
                project.AssignWorkItem(item.Id, moduleId, item.ModuleConcurrencyToken);
            }
            else if (project.RiskList?.Risks.SingleOrDefault(e => e.Text.Value == entry) is { } risk)
            {
                project.AssignRisk(risk.Id, moduleId, risk.ModuleConcurrencyToken);
            }
            else
            {
                var boundary = project.BoundaryList?.Boundaries.Single(e => e.Text.Value == entry) ?? throw new InvalidOperationException("Not loaded.");
                project.AssignBoundary(boundary.Id, moduleId, boundary.ModuleConcurrencyToken);
            }
        }
    }

    /// <summary>
    /// Finds a module by its name.
    /// </summary>
    /// <param name="project">The project, with its modules.</param>
    /// <param name="name">The name.</param>
    /// <returns>The module.</returns>
    public static ProjectModule ModuleOf(Project project, string name)
    {
        ArgumentNullException.ThrowIfNull(project);
        return project.VariantPlan?.Modules.Single(e => e.Name.Value == name) ?? throw new InvalidOperationException("Not loaded.");
    }

    /// <summary>
    /// The texts of a document that has all of them.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <returns>The texts.</returns>
    public static ProjectDocumentDefinition DocumentDefinition(string name) => new(
        ProjectDocumentName.CreateOrThrow(name),
        ProjectDocumentShortDescription.CreateOrThrow($"About *{name}*"),
        ProjectDocumentOrigin.CreateOrThrow($"https://example.com/{Uri.EscapeDataString(name)}"),
        ProjectDocumentText.CreateOrThrow($"# {name}\n\nThe text of {name}."));

    /// <summary>
    /// Stores a project built through the domain.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="project">The new project.</param>
    /// <returns>A task.</returns>
    public static async Task StoreAsync(TestedApp<Program> app, Project project)
    {
        ArgumentNullException.ThrowIfNull(app);

        var context = app.GetScopedService<AppDomainContext>();
        context.Projects.Add(project);
        for (var attempt = 1; attempt < DeadlockAttempts; attempt++)
        {
            try
            {
                await context.SaveChangesAsync(TestContext.Current.CancellationToken);
                return;
            }
            catch (Exception exception) when (SqlDeadlock.IsVictim(exception))
            {
                // Nothing was stored, and the context still holds everything as new
                await Task.Delay(TimeSpan.FromMilliseconds(100 * attempt), TestContext.Current.CancellationToken);
            }
        }

        await context.SaveChangesAsync(TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Estimates an item of a project that is not stored yet, through the domain.
    /// </summary>
    /// <param name="project">The project, with its breakdown.</param>
    /// <param name="itemName">The name of the item, a leaf.</param>
    /// <param name="optimistic">The optimistic effort.</param>
    /// <param name="mostLikely">The most likely effort.</param>
    /// <param name="pessimistic">The pessimistic effort.</param>
    public static void EstimateItem(Project project, string itemName, decimal optimistic, decimal mostLikely, decimal pessimistic)
    {
        ArgumentNullException.ThrowIfNull(project);
        var item = project.WorkBreakdown?.Items.Single(e => e.Name.Value == itemName) ?? throw new InvalidOperationException("Not loaded.");
        project.EstimateWorkItem(item.Id, Estimate(optimistic, mostLikely, pessimistic), item.EstimateConcurrencyToken);
    }

    /// <summary>
    /// Creates an estimate.
    /// </summary>
    /// <param name="optimistic">The optimistic effort.</param>
    /// <param name="mostLikely">The most likely effort.</param>
    /// <param name="pessimistic">The pessimistic effort.</param>
    /// <returns>The estimate.</returns>
    public static ThreePointEstimate Estimate(decimal optimistic, decimal mostLikely, decimal pessimistic)
        => ThreePointEstimate.Create(ManHours.CreateOrThrow(optimistic), ManHours.CreateOrThrow(mostLikely), ManHours.CreateOrThrow(pessimistic));

    /// <summary>
    /// Counts the areas of a project, read directly from the database.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="projectId">The project id.</param>
    /// <returns>The number of area rows.</returns>
    public static Task<int> CountAreasAsync(TestedApp<Program> app, Guid projectId)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>()
            .Set<ProjectArea>()
            .CountAsync(e => EF.Property<Guid>(e, "ProjectId") == projectId, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Reads a project as stored now, with its members and areas, untracked.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="id">The project id.</param>
    /// <returns>The project, or <see langword="null"/> when it does not exist.</returns>
    public static Task<Project?> FindProjectAsync(TestedApp<Program> app, Guid id)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>().AllProjects()
            .AsNoTracking()
            .AsSplitQuery()
            .SingleOrDefaultAsync(e => e.Id == id, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Reads a project as stored now, with its documents and their contents, untracked.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="id">The project id.</param>
    /// <returns>The project, or <see langword="null"/> when it does not exist.</returns>
    public static Task<Project?> FindProjectWithDocumentsAsync(TestedApp<Program> app, Guid id)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>().AllProjects()
            .AsNoTracking()
            .AsSplitQuery()
            .Include(e => e.Documents!)
            .ThenInclude(e => e.Content)
            .SingleOrDefaultAsync(e => e.Id == id, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Reads a project as stored now, with its boundaries and documents, untracked.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="id">The project id.</param>
    /// <returns>The project, or <see langword="null"/> when it does not exist.</returns>
    public static Task<Project?> FindProjectWithBoundariesAsync(TestedApp<Program> app, Guid id)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>().AllProjects()
            .AsNoTracking()
            .AsSplitQuery()
            .Include(e => e.BoundaryList)
            .Include(e => e.Documents)
            .SingleOrDefaultAsync(e => e.Id == id, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Counts stored boundaries, whose project may be deleted.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="boundaryIds">The ids of the boundaries.</param>
    /// <returns>The number of rows.</returns>
    public static Task<int> CountBoundariesAsync(TestedApp<Program> app, IEnumerable<Guid> boundaryIds)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>()
            .Set<ProjectBoundary>()
            .CountAsync(e => boundaryIds.Contains(e.Id), TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Reads a project as stored now, with its risks, untracked.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="id">The project id.</param>
    /// <returns>The project, or <see langword="null"/> when it does not exist.</returns>
    public static Task<Project?> FindProjectWithRisksAsync(TestedApp<Program> app, Guid id)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>().AllProjects()
            .AsNoTracking()
            .AsSplitQuery()
            .Include(e => e.RiskList)
            .SingleOrDefaultAsync(e => e.Id == id, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Reads a project as stored now, with its modules and variants and everything that can have a module, untracked.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="id">The project id.</param>
    /// <returns>The project, or <see langword="null"/> when it does not exist.</returns>
    public static Task<Project?> FindProjectWithModulesAsync(TestedApp<Program> app, Guid id)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>().AllProjects()
            .AsNoTracking()
            .AsSplitQuery()
            .Include(e => e.VariantPlan)
            .Include(e => e.WorkBreakdown)
            .Include(e => e.RiskList)
            .Include(e => e.BoundaryList)
            .SingleOrDefaultAsync(e => e.Id == id, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Counts stored risks, whose project may be deleted.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="riskIds">The ids of the risks.</param>
    /// <returns>The number of rows.</returns>
    public static Task<int> CountRisksAsync(TestedApp<Program> app, IEnumerable<Guid> riskIds)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>()
            .Set<ProjectRisk>()
            .CountAsync(e => riskIds.Contains(e.Id), TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Counts the stored contents of documents, which may be deleted themselves.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="documentIds">The ids of the documents.</param>
    /// <returns>The number of content rows.</returns>
    public static Task<int> CountContentsAsync(TestedApp<Program> app, IEnumerable<Guid> documentIds)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>()
            .Set<ProjectDocumentContent>()
            .CountAsync(e => documentIds.Contains(EF.Property<Guid>(e, "DocumentId")), TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Counts the memberships of a project, read directly from the database.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="projectId">The project id.</param>
    /// <returns>The number of membership rows.</returns>
    public static Task<int> CountMembershipsAsync(TestedApp<Program> app, Guid projectId)
    {
        ArgumentNullException.ThrowIfNull(app);
        return app.GetScopedService<AppDomainContext>()
            .Set<ProjectMember>()
            .CountAsync(e => EF.Property<Guid>(e, "ProjectId") == projectId, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Deletes a project with one SQL statement, which relies on the cascade of the database alone.
    /// </summary>
    /// <remarks>
    /// Test classes delete projects in parallel, and the cascade to members, areas, work items, documents, boundaries, risks, modules and variants can deadlock two of them.
    /// On small tables SQL Server prefers to scan the items of every project for the cascade. The hint, which EF cannot express,
    /// makes it look the rows up by key, so the locks stay on this project. A victim may still try again.
    /// </remarks>
    /// <param name="context">The domain context.</param>
    /// <param name="projectId">The project id.</param>
    /// <returns>A task.</returns>
    public static async Task DeleteWithOneStatementAsync(AppDomainContext context, Guid projectId)
    {
        ArgumentNullException.ThrowIfNull(context);
        for (var attempt = 1; attempt <= DeadlockAttempts; attempt++)
        {
            try
            {
                await context.Database.ExecuteSqlAsync($"DELETE FROM [projects].[Project] WHERE [Id] = {projectId} OPTION (LOOP JOIN)", CancellationToken.None);
                break;
            }
            catch (Exception exception) when (attempt < DeadlockAttempts && SqlDeadlock.IsVictim(exception))
            {
                await Task.Delay(TimeSpan.FromMilliseconds(100 * attempt), CancellationToken.None);
            }
        }
    }

    /// <summary>
    /// A client of <paramref name="app"/> that sends the <c>X-CSRF: 1</c> header, as the front end does.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <param name="csrf">Whether to send the header.</param>
    /// <returns>The client.</returns>
    public static HttpClient ClientOf(TestedApp<Program> app, bool csrf = true)
    {
        ArgumentNullException.ThrowIfNull(app);
        var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, BaseAddress = new Uri("https://localhost") });
        if (csrf)
        {
            client.DefaultRequestHeaders.Add(CsrfHeaderMiddleware.HeaderName, "1");
        }

        return client;
    }

    /// <summary>
    /// Reads the <c>code</c> and the <c>errors</c> of a problem-details answer.
    /// </summary>
    /// <param name="response">The answer.</param>
    /// <returns>The code, or <see langword="null"/>, and the messages per field.</returns>
    public static async Task<(string? Code, IReadOnlyDictionary<string, string[]> Errors)> ReadProblemAsync(HttpResponseMessage response)
    {
        ArgumentNullException.ThrowIfNull(response);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        var root = problem.RootElement;
        var code = root.TryGetProperty("code", out var codeElement) ? codeElement.GetString() : null;
        var errors = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase);
        if (root.TryGetProperty("errors", out var errorsElement) && errorsElement.ValueKind == JsonValueKind.Object)
        {
            foreach (var field in errorsElement.EnumerateObject())
            {
                errors[field.Name] = field.Value.EnumerateArray().Select(e => e.GetString() ?? string.Empty).ToArray();
            }
        }

        return (code, errors);
    }

    /// <summary>
    /// The e-mail address of a person signed in with <see cref="SignInAsync"/>.
    /// </summary>
    /// <param name="subject">The person's subject.</param>
    /// <returns>The address.</returns>
    public static string EmailOf(string subject) => $"{subject}@drozdimate.test";

    /// <summary>
    /// Creates a user record, as a first sign-in does, using its own short-lived app.
    /// </summary>
    /// <returns>The id of the record.</returns>
    public async Task<Guid> CreateUserAsync()
    {
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        return await CreateUserAsync(app);
    }

    /// <summary>
    /// Creates a user record, as a first sign-in does.
    /// </summary>
    /// <param name="app">The app under test.</param>
    /// <returns>The id of the record.</returns>
    public Task<Guid> CreateUserAsync(TestedApp<Program> app)
        => UserTestData.SignInAsync(app, _users.Request(UserTestData.NewSubject(), UserTestData.NewEmail()));

    /// <summary>
    /// Records a sign-in of a person with a name, using its own short-lived app. A second one with the same subject renames the person.
    /// </summary>
    /// <param name="subject">The person's subject, from <see cref="UserTestData.NewSubject"/>.</param>
    /// <param name="displayName">The name; <see langword="null"/> for a person without one.</param>
    /// <returns>The id of the record. The e-mail address is <see cref="EmailOf"/> the subject.</returns>
    public async Task<Guid> SignInAsync(string subject, string? displayName)
    {
        await using var app = new ServerAppBuilder(testOutputHelper).Build();
        return await UserTestData.SignInAsync(app, _users.Request(subject, EmailOf(subject), displayName));
    }

    /// <summary>
    /// An app signed in as <paramref name="userId"/> whose clock stands still until the test moves it.
    /// </summary>
    /// <param name="userId">The person's record id.</param>
    /// <param name="time">The clock.</param>
    /// <returns>The app; the caller disposes it.</returns>
    public TestedApp<Program> AppFor(Guid userId, FakeTimeProvider time)
        => new ServerAppBuilder(testOutputHelper).WithSession([AppRoles.User], userId).WithFakeTime(time).Build();

    /// <summary>
    /// An app signed in as <paramref name="userId"/>.
    /// </summary>
    /// <param name="userId">The person's record id.</param>
    /// <param name="roles">The roles of the session; only <c>user</c> when none is given.</param>
    /// <returns>The app; the caller disposes it.</returns>
    public TestedApp<Program> AppFor(Guid userId, params string[] roles)
        => new ServerAppBuilder(testOutputHelper).WithSession(roles is { Length: > 0 } ? roles : [AppRoles.User], userId).Build();

    /// <inheritdoc />
    public async ValueTask DisposeAsync()
    {
        await using (var app = new ServerAppBuilder(testOutputHelper).Build())
        {
            var context = app.GetScopedService<AppDomainContext>();
            var userIds = context.Users.Where(e => e.Identity.Issuer == _users.Issuer).Select(e => e.Id);
            var projectIds = await context.AllProjects()
                .Where(e => e.Members.Any(m => userIds.Contains(m.UserId)))
                .Select(e => e.Id)
                .ToListAsync(CancellationToken.None);

            // The answers of the users' changes
            var requesters = await userIds.ToListAsync(CancellationToken.None);
            await context.Set<IdempotentRequest>().Where(e => requesters.Contains(e.UserId)).ExecuteDeleteAsync(CancellationToken.None);

            foreach (var projectId in projectIds)
            {
                await DeleteWithOneStatementAsync(context, projectId);
            }
        }

        await _users.DisposeAsync();
    }
}

using System.Net.Http.Json;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Infrastructure;
using Drozdimate.Server.Idempotency;
using MartinDrozdik.DDD.Testing;
using Microsoft.EntityFrameworkCore;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// A member with two stored projects, one that has a bit of everything and an empty one, which every request of <see cref="ProjectEndpoints"/> fits.
/// </summary>
internal sealed class ProjectEndpointScenario
{
    /// <summary>
    /// The number of work items in <see cref="Area"/>.
    /// </summary>
    public const int WorkItemCount = 2;

    private ProjectEndpointScenario(Guid member, Project project, Project emptyProject)
    {
        Member = member;
        Project = project;
        EmptyProject = emptyProject;
    }

    public Guid Member { get; }

    public Project Project { get; }

    public Project EmptyProject { get; }

    public ProjectArea Area => Project.Areas.First();

    public ProjectArea OtherArea => Project.Areas.Last();

    public ProjectDocument Document => Project.Documents?.First() ?? throw new InvalidOperationException("Not loaded.");

    public ProjectWorkItem WorkItem => Project.WorkBreakdown?.Items.Single(e => e.Name.Value == "Plan") ?? throw new InvalidOperationException("Not loaded.");

    public ProjectBoundary Boundary => Project.BoundaryList?.Boundaries.First() ?? throw new InvalidOperationException("Not loaded.");

    public ProjectRisk Risk => Project.RiskList?.Risks.First() ?? throw new InvalidOperationException("Not loaded.");

    public ProjectRisk OtherRisk => Project.RiskList?.Risks.Last() ?? throw new InvalidOperationException("Not loaded.");

    public ProjectModule Module => ProjectTestData.ModuleOf(Project, "Payments");

    public ProjectModule OtherModule => ProjectTestData.ModuleOf(Project, "Reports");

    public ProjectVariant Variant => Project.VariantPlan?.Variants.First() ?? throw new InvalidOperationException("Not loaded.");

    public ProjectVariant OtherVariant => Project.VariantPlan?.Variants.Last() ?? throw new InvalidOperationException("Not loaded.");

    /// <summary>
    /// Stores the projects.
    /// </summary>
    /// <param name="app">Any app; the projects are stored through the domain.</param>
    /// <param name="member">The only member of both projects.</param>
    /// <returns>The scenario.</returns>
    public static async Task<ProjectEndpointScenario> CreateAsync(TestedApp<Program> app, Guid member)
    {
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), member);
        project.SetUpAreas([AreaOf("Design"), AreaOf("Build")]);
        project.AddWorkItem(project.Areas.First().Id, null, WorkItemName.CreateOrThrow("Plan"));
        project.AddWorkItem(project.Areas.First().Id, null, WorkItemName.CreateOrThrow("Draw"));
        project.AddDocument(ProjectTestData.DocumentDefinition("Brief"), member, ProjectTestData.DocumentsAddedAt);
        project.AddDocument(ProjectTestData.DocumentDefinition("Glossary"), member, ProjectTestData.DocumentsAddedAt);
        ProjectTestData.AddBoundaries(project, member, new TestBoundary(BoundaryType.Constraint, "Runs in Azure", "Why", "Brief"));
        ProjectTestData.AddRisks(
            project,
            new TestRisk("The cloud may change", "Why", RiskRating.Create(RiskLikelihood.Possible, RiskImpact.Major), 120, RiskResponse.Reduce, "How", "Plan", "Runs in Azure"),
            new TestRisk("Someone may leave"));
        ProjectTestData.AddModules(project, "Payments", "Reports");
        ProjectTestData.AddVariant(project, "Basic", "Payments");
        ProjectTestData.AddVariant(project, "Full", "Payments", "Reports");
        ProjectTestData.Assign(project, "Payments", "Draw", "Someone may leave", "Runs in Azure");
        await ProjectTestData.StoreAsync(app, project);

        var emptyProject = await ProjectTestData.CreateProjectAsync(app, "Empty", member);
        return new ProjectEndpointScenario(member, project, emptyProject);
    }

    /// <summary>
    /// Sends a request of <see cref="ProjectEndpoints"/>.
    /// </summary>
    /// <param name="app">The app of the person who sends it.</param>
    /// <param name="endpoint">The name of the endpoint.</param>
    /// <param name="addressed">The project to address instead of the scenario's own.</param>
    /// <returns>The answer.</returns>
    public async Task<HttpResponseMessage> SendAsync(TestedApp<Program> app, string endpoint, Project? addressed = null)
    {
        var (method, path, body) = ProjectEndpoints.Of(endpoint, this, addressed);
        using var request = new HttpRequestMessage(method, path)
        {
            Content = body is not null ? JsonContent.Create(body) : null,
        };
        request.Headers.Add(IdempotencyKeyHeader.Name, Guid.NewGuid().ToString());
        return await ProjectTestData.ClientOf(app).SendAsync(request, TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Describes everything stored about both projects that a request can change, to compare it before and after one.
    /// </summary>
    /// <param name="app">Any app.</param>
    /// <returns>One line per stored thing.</returns>
    public async Task<IReadOnlyList<string>> ReadStoredAsync(TestedApp<Program> app)
    {
        var projects = await app.GetScopedService<AppDomainContext>().AllProjects()
            .AsNoTracking()
            .AsSplitQuery()
            .Include(e => e.WorkBreakdown)
            .Include(e => e.Documents)
            .Include(e => e.BoundaryList)
            .Include(e => e.RiskList)
            .Include(e => e.VariantPlan)
            .Where(e => e.Id == Project.Id || e.Id == EmptyProject.Id)
            .ToListAsync(TestContext.Current.CancellationToken);

        return [.. projects.SelectMany(Describe).Order(StringComparer.Ordinal)];

        static IEnumerable<string> Describe(Project project) =>
        [
            $"project {project.Id} {project.Name.Value} {project.ConcurrencyToken} {project.AreasConcurrencyToken} {project.DocumentsConcurrencyToken} {project.EstimationConcurrencyToken} {project.Warranty.Value} {project.WarrantyConcurrencyToken}",
            .. project.Members.Select(e => $"member {project.Id} {e.UserId}"),
            .. project.Areas.Select(e => $"area {e.Id} {e.Position} {e.ConcurrencyToken}"),
            .. (project.Documents ?? []).Select(e => $"document {e.Id} {e.Position} {e.State.Name.Key} {e.ConcurrencyToken}"),
            .. (project.WorkBreakdown?.Items ?? []).Select(e => $"item {e.Id} {e.AreaId} {e.ParentWorkItemId} {e.Position} {e.ConcurrencyToken} {e.EstimateConcurrencyToken} {e.ModuleId} {e.ModuleConcurrencyToken}"),
            $"boundaries {project.BoundaryList?.ConcurrencyToken}",
            .. (project.BoundaryList?.Boundaries ?? []).Select(e => $"boundary {e.Id} {e.Type.Name.Key} {e.Position} {e.SourceDocumentId} {e.ConcurrencyToken} {e.ModuleId} {e.ModuleConcurrencyToken}"),
            $"risks {project.RiskList?.ConcurrencyToken}",
            .. (project.RiskList?.Risks ?? []).Select(e => $"risk {e.Id} {e.Position} {e.WorkItemId} {e.BoundaryId} {e.ConcurrencyToken} {e.ModuleId} {e.ModuleConcurrencyToken}"),
            $"plan {project.VariantPlan?.ConcurrencyToken}",
            .. (project.VariantPlan?.Modules ?? []).Select(e => $"module {e.Id} {e.Position} {e.ConcurrencyToken}"),
            .. (project.VariantPlan?.Variants ?? []).Select(e => $"variant {e.Id} {e.Position} {e.ConcurrencyToken} {string.Join(' ', e.ModuleIds.Order())}"),
        ];
    }

    private static ProjectAreaDefinition AreaOf(string name)
        => new(ProjectAreaName.CreateOrThrow(name), ProjectAreaDescription.Empty, WorkloadShare.CreateOrThrow(50));
}

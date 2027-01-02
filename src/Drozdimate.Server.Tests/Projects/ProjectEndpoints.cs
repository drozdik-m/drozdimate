using Drozdimate.Domain.Projects;

namespace Drozdimate.Server.Tests.Projects;

/// <summary>
/// One valid request per endpoint that addresses a project, for the access rules that hold for all of them.
/// </summary>
/// <remarks>
/// An endpoint is named by its method and its route as the server declares it, such as <c>GET api/projects/{id:guid}</c>.
/// <see cref="ProjectMembershipTests"/> fails while an endpoint of the server is missing here.
/// </remarks>
internal static class ProjectEndpoints
{
    /// <summary>
    /// The endpoint that needs a project without areas.
    /// </summary>
    public const string SetUpAreas = "POST api/projects/{projectId:guid}/areas/setup";

    // Built from the scenario and the addressed project, whose list versions a request has to name
    private static readonly Dictionary<string, Func<ProjectEndpointScenario, Project, (string Query, object? Body)>> Requests = new(StringComparer.Ordinal)
    {
        // Projects
        ["GET api/projects/{id:guid}"] = (_, _) => (string.Empty, null),
        ["DELETE api/projects/{id:guid}"] = (_, _) => (string.Empty, null),
        ["PUT api/projects/{id:guid}/name"] = (e, _) => (string.Empty, new { name = "Renamed", version = e.Project.ConcurrencyToken }),
        ["PUT api/projects/{id:guid}/estimation-settings"] = (e, _) => (string.Empty, new { correlation = 0.4, spreadDivisor = 2, rangeConfidence = 95, version = e.Project.EstimationConcurrencyToken }),
        ["PUT api/projects/{id:guid}/warranty"] = (e, _) => (string.Empty, new { warranty = 30, version = e.Project.WarrantyConcurrencyToken }),
        ["GET api/projects/{id:guid}/export"] = (_, _) => ("?documents=true", null),

        // Areas
        ["GET api/projects/{projectId:guid}/areas"] = (_, _) => (string.Empty, null),
        [SetUpAreas] = (_, _) => (string.Empty, new { areas = new[] { Area("Analysis", 100) } }),
        ["POST api/projects/{projectId:guid}/areas"] = (_, _) => (string.Empty, Area("Analysis", 10)),
        ["PUT api/projects/{projectId:guid}/areas/{areaId:guid}"] = (e, _) => (string.Empty, new { name = "Changed", description = string.Empty, targetWorkloadShare = 40, version = e.Area.ConcurrencyToken }),
        ["DELETE api/projects/{projectId:guid}/areas/{areaId:guid}"] = (e, _) => ($"?version={e.Area.ConcurrencyToken}&workItemCount={ProjectEndpointScenario.WorkItemCount}", null),
        ["PUT api/projects/{projectId:guid}/areas/{areaId:guid}/position"] = (_, project) => (string.Empty, new { position = 2, version = project.AreasConcurrencyToken }),

        // Documents
        ["GET api/projects/{projectId:guid}/documents"] = (_, _) => (string.Empty, null),
        ["GET api/projects/{projectId:guid}/documents/{documentId:guid}"] = (_, _) => (string.Empty, null),
        ["POST api/projects/{projectId:guid}/documents"] = (_, _) => (string.Empty, Texts("New")),
        ["PUT api/projects/{projectId:guid}/documents/{documentId:guid}"] = (e, _) => (string.Empty, new { name = "Saved", shortDescription = string.Empty, origin = string.Empty, content = string.Empty, version = e.Document.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/documents/{documentId:guid}/state"] = (_, _) => (string.Empty, new { state = "outdated" }),
        ["PUT api/projects/{projectId:guid}/documents/{documentId:guid}/position"] = (_, project) => (string.Empty, new { position = 2, version = project.DocumentsConcurrencyToken }),
        ["DELETE api/projects/{projectId:guid}/documents/{documentId:guid}"] = (e, _) => ($"?version={e.Document.ConcurrencyToken}", null),

        // Work items
        ["GET api/projects/{projectId:guid}/work-items"] = (_, _) => (string.Empty, null),
        ["POST api/projects/{projectId:guid}/work-items"] = (e, _) => (string.Empty, new { areaId = e.Area.Id, parentWorkItemId = (Guid?)null, name = "New" }),
        ["PUT api/projects/{projectId:guid}/work-items/{itemId:guid}/name"] = (e, _) => (string.Empty, new { name = "Renamed", version = e.WorkItem.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/work-items/{itemId:guid}/description"] = (e, _) => (string.Empty, new { description = "Details.", version = e.WorkItem.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/work-items/{itemId:guid}/estimate"] = (e, _) => (string.Empty, new { estimate = new { optimistic = 1, mostLikely = 2, pessimistic = 6 }, version = e.WorkItem.EstimateConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/work-items/{itemId:guid}/place"] = (e, _) => (string.Empty, new { areaId = e.OtherArea.Id, parentWorkItemId = (Guid?)null, afterItemId = (Guid?)null }),
        ["POST api/projects/{projectId:guid}/work-items/{itemId:guid}/duplicate"] = (_, _) => (string.Empty, null),
        ["DELETE api/projects/{projectId:guid}/work-items/{itemId:guid}"] = (_, _) => (string.Empty, null),
        ["POST api/projects/{projectId:guid}/work-items/restore"] = (e, _) => (string.Empty, new
        {
            areaId = e.Area.Id,
            parentWorkItemId = (Guid?)null,
            previousSiblingIds = Array.Empty<Guid>(),
            items = new[] { new { id = Guid.NewGuid(), parentWorkItemId = (Guid?)null, name = "Restored", description = string.Empty, estimate = (object?)null, moduleId = (Guid?)e.Module.Id } },
            riskLinks = Array.Empty<object>(),
        }),

        ["PUT api/projects/{projectId:guid}/work-items/{itemId:guid}/module"] = (e, _) => (string.Empty, new { moduleId = e.Module.Id, version = e.WorkItem.ModuleConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/work-items/{itemId:guid}/module/restore"] = (e, _) => (string.Empty, new { moduleId = e.Module.Id, version = e.WorkItem.ModuleConcurrencyToken, below = Array.Empty<object>() }),

        // Boundaries
        ["GET api/projects/{projectId:guid}/boundaries"] = (_, _) => (string.Empty, null),
        ["POST api/projects/{projectId:guid}/boundaries"] = (_, _) => (string.Empty, new { type = "constraint", texts = new[] { "New" } }),
        ["PUT api/projects/{projectId:guid}/boundaries/{boundaryId:guid}/text"] = (e, _) => (string.Empty, new { text = "Changed", version = e.Boundary.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/boundaries/{boundaryId:guid}/description"] = (e, _) => (string.Empty, new { description = "Details.", version = e.Boundary.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/boundaries/{boundaryId:guid}/source"] = (e, _) => (string.Empty, new { sourceDocumentId = (Guid?)null, version = e.Boundary.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/boundaries/{boundaryId:guid}/place"] = (_, _) => (string.Empty, new { type = "exclusion", afterBoundaryId = (Guid?)null }),
        ["PUT api/projects/{projectId:guid}/boundaries/{boundaryId:guid}/type"] = (_, _) => (string.Empty, new { type = "exclusion" }),
        ["POST api/projects/{projectId:guid}/boundaries/{boundaryId:guid}/duplicate"] = (_, _) => (string.Empty, null),
        ["DELETE api/projects/{projectId:guid}/boundaries/{boundaryId:guid}"] = (_, _) => (string.Empty, null),
        ["POST api/projects/{projectId:guid}/boundaries/restore"] = (e, _) => (string.Empty, new
        {
            type = "constraint",
            previousBoundaryIds = Array.Empty<Guid>(),
            text = "Restored",
            description = string.Empty,
            sourceDocumentId = (Guid?)null,
            moduleId = (Guid?)e.Module.Id,
            linkedRiskIds = Array.Empty<Guid>(),
        }),
        ["PUT api/projects/{projectId:guid}/boundaries/{boundaryId:guid}/module"] = (e, _) => (string.Empty, new { moduleId = e.OtherModule.Id, version = e.Boundary.ModuleConcurrencyToken }),

        // Risks
        ["GET api/projects/{projectId:guid}/risks"] = (_, _) => (string.Empty, null),
        ["POST api/projects/{projectId:guid}/risks"] = (_, _) => (string.Empty, new { texts = new[] { "New" } }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/text"] = (e, _) => (string.Empty, new { text = "Changed", version = e.Risk.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/description"] = (e, _) => (string.Empty, new { description = "Details.", version = e.Risk.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/rating"] = (e, _) => (string.Empty, new { rating = new { likelihood = "rare", impact = "minor" }, version = e.Risk.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/impact-mh"] = (e, _) => (string.Empty, new { impactMh = 8, version = e.Risk.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/response"] = (e, _) => (string.Empty, new { response = "accept", version = e.Risk.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/response-note"] = (e, _) => (string.Empty, new { note = "New", version = e.Risk.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/work-item"] = (e, _) => (string.Empty, new { workItemId = (Guid?)null, version = e.Risk.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/boundary"] = (e, _) => (string.Empty, new { boundaryId = (Guid?)null, version = e.Risk.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/place"] = (e, _) => (string.Empty, new { afterRiskId = e.OtherRisk.Id }),
        ["POST api/projects/{projectId:guid}/risks/{riskId:guid}/duplicate"] = (_, _) => (string.Empty, null),
        ["DELETE api/projects/{projectId:guid}/risks/{riskId:guid}"] = (_, _) => (string.Empty, null),
        ["POST api/projects/{projectId:guid}/risks/restore"] = (e, _) => (string.Empty, new
        {
            previousRiskIds = Array.Empty<Guid>(),
            text = "Restored",
            description = string.Empty,
            rating = new { likelihood = "rare", impact = "severe" },
            impactMh = 8,
            response = "accept",
            responseNote = string.Empty,
            workItemId = e.WorkItem.Id,
            boundaryId = e.Boundary.Id,
            moduleId = (Guid?)e.Module.Id,
        }),
        ["PUT api/projects/{projectId:guid}/risks/{riskId:guid}/module"] = (e, _) => (string.Empty, new { moduleId = e.Module.Id, version = e.Risk.ModuleConcurrencyToken }),

        // Modules
        ["GET api/projects/{projectId:guid}/modules"] = (_, _) => (string.Empty, null),
        ["POST api/projects/{projectId:guid}/modules"] = (_, _) => (string.Empty, new { name = "New" }),
        ["PUT api/projects/{projectId:guid}/modules/{moduleId:guid}/name"] = (e, _) => (string.Empty, new { name = "Renamed", version = e.Module.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/modules/{moduleId:guid}/description"] = (e, _) => (string.Empty, new { description = "Details.", version = e.Module.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/modules/{moduleId:guid}/color"] = (e, _) => (string.Empty, new { color = "pink", version = e.Module.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/modules/{moduleId:guid}/place"] = (e, _) => (string.Empty, new { afterModuleId = e.OtherModule.Id }),
        ["DELETE api/projects/{projectId:guid}/modules/{moduleId:guid}"] = (_, _) => ("?workItems=1&risks=1&boundaries=1", null),

        // Variants
        ["GET api/projects/{projectId:guid}/variants"] = (_, _) => (string.Empty, null),
        ["POST api/projects/{projectId:guid}/variants"] = (_, _) => (string.Empty, new { name = "New" }),
        ["PUT api/projects/{projectId:guid}/variants/{variantId:guid}/name"] = (e, _) => (string.Empty, new { name = "Renamed", version = e.Variant.ConcurrencyToken }),
        ["PUT api/projects/{projectId:guid}/variants/{variantId:guid}/modules/{moduleId:guid}"] = (_, _) => (string.Empty, new { isIncluded = false }),
        ["PUT api/projects/{projectId:guid}/variants/{variantId:guid}/place"] = (e, _) => (string.Empty, new { afterVariantId = e.OtherVariant.Id }),
        ["POST api/projects/{projectId:guid}/variants/{variantId:guid}/duplicate"] = (_, _) => (string.Empty, null),
        ["DELETE api/projects/{projectId:guid}/variants/{variantId:guid}"] = (_, _) => (string.Empty, null),
    };

    /// <summary>
    /// Gets the names of the endpoints.
    /// </summary>
    public static IReadOnlyCollection<string> Names => Requests.Keys;

    /// <summary>
    /// Builds the request a member of the project would send.
    /// </summary>
    /// <param name="endpoint">The name of the endpoint.</param>
    /// <param name="scenario">The project with its areas, documents, work items, boundaries, risks, modules and variants.</param>
    /// <param name="addressed">The project to address instead of the scenario's own.</param>
    /// <returns>The method, the path and the body.</returns>
    public static (HttpMethod Method, string Path, object? Body) Of(string endpoint, ProjectEndpointScenario scenario, Project? addressed = null)
    {
        var project = addressed ?? (endpoint == SetUpAreas ? scenario.EmptyProject : scenario.Project);
        var (query, body) = Requests[endpoint](scenario, project);
        var parts = endpoint.Split(' ');
        var id = project.Id.ToString();
        var path = parts[1]
            .Replace("{id:guid}", id, StringComparison.Ordinal)
            .Replace("{projectId:guid}", id, StringComparison.Ordinal)
            .Replace("{areaId:guid}", scenario.Area.Id.ToString(), StringComparison.Ordinal)
            .Replace("{documentId:guid}", scenario.Document.Id.ToString(), StringComparison.Ordinal)
            .Replace("{itemId:guid}", scenario.WorkItem.Id.ToString(), StringComparison.Ordinal)
            .Replace("{boundaryId:guid}", scenario.Boundary.Id.ToString(), StringComparison.Ordinal)
            .Replace("{riskId:guid}", scenario.Risk.Id.ToString(), StringComparison.Ordinal)
            .Replace("{moduleId:guid}", scenario.Module.Id.ToString(), StringComparison.Ordinal)
            .Replace("{variantId:guid}", scenario.Variant.Id.ToString(), StringComparison.Ordinal);
        return (new HttpMethod(parts[0]), $"/{path}{query}", body);
    }

    private static object Area(string name, int share) => new { name, description = string.Empty, targetWorkloadShare = share };

    private static object Texts(string name) => new { name, shortDescription = string.Empty, origin = string.Empty, content = string.Empty };
}

using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.WorkItems;

namespace Drozdimate.Business.Seeds.TestProject;

/// <summary>
/// Builds the "Test project" from <see cref="TestProjectContent"/>.
/// </summary>
/// <remarks>
/// It goes through the domain like a person's changes do, so the project obeys every rule and limit.
/// </remarks>
internal static class TestProjectSeed
{
    /// <summary>
    /// Builds a new project; the caller stores it.
    /// </summary>
    /// <param name="userId">The user record of the person who becomes the only member.</param>
    /// <param name="now">The current time.</param>
    /// <returns>The project with its documents, boundaries, areas, work items and risks.</returns>
    public static Project Create(Guid userId, DateTimeOffset now)
    {
        var project = Project.Create(ProjectName.CreateOrThrow(TestProjectContent.Name), userId);
        foreach (var document in TestProjectContent.Documents)
        {
            AddDocument(project, document, userId, now);
        }

        foreach (var boundary in TestProjectContent.Boundaries)
        {
            AddBoundary(project, boundary);
        }

        var seedAreas = TestProjectContent.Areas;
        project.SetUpAreas([.. seedAreas.Select(ToDefinition)]);
        foreach (var (area, seedArea) in project.Areas.Zip(seedAreas))
        {
            AddItems(project, area.Id, null, seedArea.Items);
        }

        // Last, because they are linked to work items and boundaries
        foreach (var risk in TestProjectContent.Risks)
        {
            AddRisk(project, risk);
        }

        return project;
    }

    private static void AddDocument(Project project, SeedDocument seedDocument, Guid userId, DateTimeOffset now)
    {
        var definition = new ProjectDocumentDefinition(
            ProjectDocumentName.CreateOrThrow(seedDocument.Name),
            ProjectDocumentShortDescription.CreateOrThrow(Normalize(seedDocument.ShortDescription)),
            ProjectDocumentOrigin.CreateOrThrow(seedDocument.Origin),
            ProjectDocumentText.CreateOrThrow(Normalize(seedDocument.Content)));
        var document = project.AddDocument(definition, userId, now);

        // A new document is current already, and marking it so changes nothing
        project.MarkDocument(document.Id, seedDocument.State, userId, now);
    }

    private static void AddBoundary(Project project, SeedBoundary seedBoundary)
    {
        var boundary = project.AddBoundaries(seedBoundary.Type, [BoundaryText.CreateOrThrow(seedBoundary.Text)])[0];
        if (seedBoundary.Description.Length > 0)
        {
            project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow(Normalize(seedBoundary.Description)), boundary.ConcurrencyToken);
        }

        if (seedBoundary.Source is not null)
        {
            var source = project.Documents?.Single(e => e.Name.Value == seedBoundary.Source);
            project.SetBoundarySource(boundary.Id, source?.Id, boundary.ConcurrencyToken);
        }
    }

    private static ProjectAreaDefinition ToDefinition(SeedArea area)
        => new(
            ProjectAreaName.CreateOrThrow(area.Name),
            ProjectAreaDescription.CreateOrThrow(Normalize(area.Description)),
            WorkloadShare.CreateOrThrow(area.Share));

    private static void AddItems(Project project, Guid areaId, Guid? parentId, IReadOnlyList<SeedItem> seedItems)
    {
        foreach (var seedItem in seedItems)
        {
            var item = project.AddWorkItem(areaId, parentId, WorkItemName.CreateOrThrow(seedItem.Name));
            if (seedItem.Description.Length > 0)
            {
                project.DescribeWorkItem(item.Id, WorkItemDescription.CreateOrThrow(Normalize(seedItem.Description)), item.ConcurrencyToken);
            }

            // Before the children: only an item without any can be estimated, and it keeps the estimate when it gets some
            if (seedItem.Estimate is not null)
            {
                project.EstimateWorkItem(item.Id, ToEstimate(seedItem.Estimate), item.EstimateConcurrencyToken);
            }

            AddItems(project, areaId, item.Id, seedItem.Children);
        }
    }

    private static void AddRisk(Project project, SeedRisk seedRisk)
    {
        var risk = project.AddRisks([RiskText.CreateOrThrow(seedRisk.Text)])[0];
        if (seedRisk.Description.Length > 0)
        {
            project.DescribeRisk(risk.Id, RiskDescription.CreateOrThrow(Normalize(seedRisk.Description)), risk.ConcurrencyToken);
        }

        // Without a value, these change nothing
        project.RateRisk(risk.Id, seedRisk.Rating, risk.ConcurrencyToken);
        project.SetRiskImpactMh(risk.Id, seedRisk.ImpactMh is { } impact ? RiskImpactMh.CreateOrThrow(impact) : null, risk.ConcurrencyToken);
        project.RespondToRisk(risk.Id, seedRisk.Response, risk.ConcurrencyToken);
        if (seedRisk.ResponseNote.Length > 0)
        {
            project.NoteRiskResponse(risk.Id, RiskResponseNote.CreateOrThrow(seedRisk.ResponseNote), risk.ConcurrencyToken);
        }

        if (seedRisk.WorkItem.Count > 0)
        {
            project.LinkRiskToWorkItem(risk.Id, FindItem(project, seedRisk.WorkItem), risk.ConcurrencyToken);
        }

        if (seedRisk.Boundary is not null)
        {
            var boundary = project.BoundaryList?.Boundaries.Single(e => e.Text.Value == seedRisk.Boundary);
            project.LinkRiskToBoundary(risk.Id, boundary?.Id, risk.ConcurrencyToken);
        }
    }

    /// <summary>
    /// Finds a work item by the names that lead to it, from its area down.
    /// </summary>
    private static Guid? FindItem(Project project, IReadOnlyList<string> path)
    {
        var area = project.Areas.Single(e => e.Name.Value == path[0]);
        Guid? itemId = null;
        foreach (var name in path.Skip(1))
        {
            itemId = project.WorkBreakdown?.Items.Single(e => e.AreaId == area.Id && e.ParentWorkItemId == itemId && e.Name.Value == name).Id;
        }

        return itemId;
    }

    private static ThreePointEstimate ToEstimate(SeedEstimate estimate)
        => ThreePointEstimate.Create(
            ManHours.CreateOrThrow(estimate.Optimistic),
            ManHours.CreateOrThrow(estimate.MostLikely),
            ManHours.CreateOrThrow(estimate.Pessimistic));

    /// <summary>
    /// Gives a text the line breaks a browser sends.
    /// </summary>
    /// <remarks>
    /// Raw string literals take the line breaks of the source file, which differ between a Windows and a Linux checkout.
    /// </remarks>
    private static string Normalize(string text) => text.ReplaceLineEndings("\n");
}

using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Estimation;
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
    /// <returns>The project with its documents, boundaries, areas and work items.</returns>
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

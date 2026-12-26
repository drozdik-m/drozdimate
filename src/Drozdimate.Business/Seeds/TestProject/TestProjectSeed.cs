using Drozdimate.Domain.Projects;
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
    /// <returns>The project with its description, areas and work items.</returns>
    public static Project Create(Guid userId)
    {
        var project = Project.Create(ProjectName.CreateOrThrow(TestProjectContent.Name), userId);
        project.UpdateDescription(ProjectDescription.CreateOrThrow(Normalize(TestProjectContent.Description)), project.ConcurrencyToken);

        var seedAreas = TestProjectContent.Areas;
        project.SetUpAreas([.. seedAreas.Select(ToDefinition)]);
        foreach (var (area, seedArea) in project.Areas.Zip(seedAreas))
        {
            AddItems(project, area.Id, null, seedArea.Items);
        }

        return project;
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
            ManHours.CreateOrThrow(estimate.Pessimistic),
            ManHours.CreateOrThrow(estimate.MostLikely));

    /// <summary>
    /// Gives a text the line breaks a browser sends.
    /// </summary>
    /// <remarks>
    /// Raw string literals take the line breaks of the source file, which differ between a Windows and a Linux checkout.
    /// </remarks>
    private static string Normalize(string text) => text.ReplaceLineEndings("\n");
}

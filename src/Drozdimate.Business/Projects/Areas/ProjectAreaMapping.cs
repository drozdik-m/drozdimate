using Drozdimate.Business.Api.Projects.Areas;
using Drozdimate.Domain.Projects;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Business.Projects.Areas;

/// <summary>
/// What the area requests share: the mapping between the API contracts and the domain.
/// </summary>
internal static class ProjectAreaMapping
{
    /// <summary>
    /// Maps a project's areas to the model every area request returns.
    /// </summary>
    /// <remarks>
    /// The total and whether it is complete come from the domain, so the API never computes them on its own.
    /// </remarks>
    /// <param name="project">The project with its areas loaded.</param>
    /// <returns>The model, with the areas in their order.</returns>
    public static ProjectAreasModel ToModel(Project project) => new()
    {
        Version = project.AreasConcurrencyToken,
        ShareTotal = project.AreaShareTotal,
        SharesComplete = project.HasCompleteAreaShares,
        Items = [.. project.Areas.Select(ToModel)],
    };

    /// <summary>
    /// Builds the domain content of an area from what a person entered.
    /// </summary>
    /// <param name="request">The entered content.</param>
    /// <returns>The checked content.</returns>
    /// <exception cref="BusinessRuleValidationException">A value breaks its rule: the name, the description or the share, with the field as the detail key.</exception>
    public static ProjectAreaDefinition ToDefinition(ProjectAreaContentRequest request) => new(
        ProjectAreaName.CreateOrThrow(request.Name),
        ProjectAreaDescription.CreateOrThrow(request.Description),
        WorkloadShare.CreateOrThrow(request.TargetWorkloadShare));

    private static ProjectAreaModel ToModel(ProjectArea area) => new()
    {
        Id = area.Id,
        Name = area.Name.Value,
        Description = area.Description.Value,
        TargetWorkloadShare = area.TargetWorkloadShare.Value,
        Position = area.Position,
        Version = area.ConcurrencyToken,
    };
}

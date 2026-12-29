using Drozdimate.Business.Api.Projects;
using Drozdimate.Business.Api.Projects.Estimation;
using Drozdimate.Domain.Projects;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Business.Projects;

/// <summary>
/// What the project requests share: the model mapping and the not-found answer.
/// </summary>
internal static class ProjectMapping
{
    /// <summary>
    /// Maps a project to the model the API returns; its concurrency token is the version.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <returns>The model.</returns>
    public static ProjectModel ToModel(Project project) => new()
    {
        Id = project.Id,
        Name = project.Name.Value,
        Version = project.ConcurrencyToken,
        Estimation = new EstimationSettingsModel
        {
            Correlation = project.EstimationSettings.Correlation.Value,
            SpreadDivisor = project.EstimationSettings.SpreadDivisor.Value,
            RangeConfidence = project.EstimationSettings.RangeConfidence.Value,
            Version = project.EstimationConcurrencyToken,
        },
        Warranty = project.Warranty.Value,
        WarrantyVersion = project.WarrantyConcurrencyToken,
    };

    /// <summary>
    /// The answer for an unknown project and for one the person is not a member of.
    /// </summary>
    /// <returns>The exception to throw.</returns>
    public static BusinessNotFoundException NotFound() => new("The project does not exist, or you are not a member.");
}

namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// All modules of a project.
/// </summary>
public class ProjectModulesModel
{
    /// <summary>
    /// Gets the modules, ordered by position.
    /// </summary>
    public required IReadOnlyList<ProjectModuleModel> Items { get; init; } = [];
}

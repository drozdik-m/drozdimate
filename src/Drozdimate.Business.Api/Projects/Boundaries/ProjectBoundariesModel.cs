namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// Boundaries of a project: all of them, or the ones an add created.
/// </summary>
public class ProjectBoundariesModel
{
    /// <summary>
    /// Gets the boundaries, ordered by type (constraints, assumptions, exclusions) and position.
    /// </summary>
    public required IReadOnlyList<ProjectBoundaryModel> Items { get; init; } = [];
}

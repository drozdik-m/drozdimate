namespace Drozdimate.Business.Api.Projects.Risks;

/// <summary>
/// Risks of a project: all of them, or the ones an add created.
/// </summary>
public class ProjectRisksModel
{
    /// <summary>
    /// Gets the risks, ordered by position.
    /// </summary>
    public required IReadOnlyList<ProjectRiskModel> Items { get; init; } = [];
}

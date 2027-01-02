namespace Drozdimate.Business.Api.Projects.Variants;

/// <summary>
/// All variants of a project.
/// </summary>
public class ProjectVariantsModel
{
    /// <summary>
    /// Gets the variants, ordered by position.
    /// </summary>
    public required IReadOnlyList<ProjectVariantModel> Items { get; init; } = [];
}

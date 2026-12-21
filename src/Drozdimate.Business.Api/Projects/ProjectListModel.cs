namespace Drozdimate.Business.Api.Projects;

/// <summary>
/// A project as the home page lists it.
/// </summary>
public class ProjectListModel
{
    /// <summary>
    /// Gets the project's id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the project's name.
    /// </summary>
    public required string Name { get; init; } = string.Empty;
}

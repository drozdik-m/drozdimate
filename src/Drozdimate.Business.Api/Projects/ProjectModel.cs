namespace Drozdimate.Business.Api.Projects;

/// <summary>
/// A project as its detail page shows and edits it.
/// </summary>
public class ProjectModel
{
    /// <summary>
    /// Gets the project's id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the project's name.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the Markdown description, exactly as saved; empty when there is none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the version of the project's content. Edits send it back; the server refuses an edit with <see cref="ProjectErrorCodes.Changed"/> when someone saved in between.
    /// </summary>
    public required Guid Version { get; init; }
}

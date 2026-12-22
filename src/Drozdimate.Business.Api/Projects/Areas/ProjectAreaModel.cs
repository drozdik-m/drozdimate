namespace Drozdimate.Business.Api.Projects.Areas;

/// <summary>
/// One area of a project, as a row of the Areas section shows and edits it.
/// </summary>
public class ProjectAreaModel
{
    /// <summary>
    /// Gets the area's id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the area's name.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the area's description, exactly as saved; empty when there is none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the share of the project's effort recommended for the area, in whole percent.
    /// </summary>
    public required int TargetWorkloadShare { get; init; }

    /// <summary>
    /// Gets the area's place in the order, from 1 to the number of areas.
    /// </summary>
    public required int Position { get; init; }

    /// <summary>
    /// Gets the version of the area's content. Saves and deletes send it back; the server refuses them with
    /// <see cref="ProjectAreaErrorCodes.AreaChanged"/> when someone changed the area in between.
    /// </summary>
    public required Guid Version { get; init; }
}

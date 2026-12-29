using Drozdimate.Business.Api.Projects.Estimation;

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
    /// Gets the version of the project's content. Edits send it back; the server refuses an edit with <see cref="ProjectErrorCodes.Changed"/> when someone saved in between.
    /// </summary>
    public required Guid Version { get; init; }

    /// <summary>
    /// Gets the numbers that decide how wide the project's ranges are, with a version of their own.
    /// </summary>
    public required EstimationSettingsModel Estimation { get; init; }

    /// <summary>
    /// Gets the extra effort for fixing defects free of charge after delivery, in whole percent.
    /// </summary>
    public required int Warranty { get; init; }

    /// <summary>
    /// Gets the version of the warranty. An edit of it sends this one back; the server refuses it with <see cref="ProjectErrorCodes.WarrantyChanged"/> when someone saved in between.
    /// </summary>
    public required Guid WarrantyVersion { get; init; }
}

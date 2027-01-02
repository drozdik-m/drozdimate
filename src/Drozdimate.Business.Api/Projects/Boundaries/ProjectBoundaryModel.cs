using Drozdimate.Business.Api.Projects.Variants;

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// One boundary of a project, as a row of the Boundaries section shows it.
/// </summary>
public class ProjectBoundaryModel
{
    /// <summary>
    /// Gets the boundary's id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the type; it decides the group the boundary is shown in.
    /// </summary>
    public required ProjectBoundaryTypeModel Type { get; init; }

    /// <summary>
    /// Gets the place within the type, from 1 to the number of its boundaries.
    /// </summary>
    public required int Position { get; init; }

    /// <summary>
    /// Gets the statement, on one line.
    /// </summary>
    public required string Text { get; init; } = string.Empty;

    /// <summary>
    /// Gets the background of the statement, exactly as saved; empty when there is none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the document of the project the boundary comes from, or <see langword="null"/>.
    /// </summary>
    public required Guid? SourceDocumentId { get; init; }

    /// <summary>
    /// Gets the version of the text, the description and the source. Changes of any of them send it back; the server refuses them with
    /// <see cref="ProjectBoundaryErrorCodes.BoundaryChanged"/> when someone changed the boundary in between. A move does not change it.
    /// </summary>
    public required Guid Version { get; init; }

    /// <summary>
    /// Gets the own module of the boundary, or <see langword="null"/>. Without one, it counts in every variant.
    /// </summary>
    public required Guid? ModuleId { get; init; }

    /// <summary>
    /// Gets the version of the own module. An assignment sends it back; the server refuses it with <see cref="ProjectVariantErrorCodes.EntryModuleChanged"/>
    /// when someone changed the module in between. No other change of the boundary needs it.
    /// </summary>
    public required Guid ModuleVersion { get; init; }
}

namespace Drozdimate.Business.Api.Projects.Boundaries;

/// <summary>
/// A deleted boundary: what a <see cref="RestoreProjectBoundaryRequest"/> needs to undo the delete.
/// </summary>
/// <remarks>
/// The server keeps no copy a person could come back to later, so the caller holds this one for as long as it offers the undo.
/// </remarks>
public class DeletedProjectBoundaryModel
{
    /// <summary>
    /// Gets the type.
    /// </summary>
    public required ProjectBoundaryTypeModel Type { get; init; }

    /// <summary>
    /// Gets the boundaries of the type that were before the deleted one, the nearest first.
    /// </summary>
    public required IReadOnlyList<Guid> PreviousBoundaryIds { get; init; } = [];

    /// <summary>
    /// Gets the statement.
    /// </summary>
    public required string Text { get; init; } = string.Empty;

    /// <summary>
    /// Gets the description; empty when there was none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the document the boundary came from, or <see langword="null"/>.
    /// </summary>
    public required Guid? SourceDocumentId { get; init; }

    /// <summary>
    /// Gets the own module, or <see langword="null"/> when there is none.
    /// </summary>
    public required Guid? ModuleId { get; init; }

    /// <summary>
    /// Gets the risks that lost their link to the boundary.
    /// </summary>
    public required IReadOnlyList<Guid> LinkedRiskIds { get; init; } = [];
}

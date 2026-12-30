using Drozdimate.Business.Api.Projects.Boundaries;

namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// One boundary of a project.
/// </summary>
public class ExportBoundaryModel
{
    /// <summary>
    /// Gets the boundary id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets whether it is a constraint, an assumption or an exclusion.
    /// </summary>
    public required ProjectBoundaryTypeModel Type { get; init; }

    /// <summary>
    /// Gets the text.
    /// </summary>
    public required string Text { get; init; } = string.Empty;

    /// <summary>
    /// Gets the description; empty when there is none.
    /// </summary>
    public required string Description { get; init; } = string.Empty;

    /// <summary>
    /// Gets the id of the document it comes from, which is in the same answer; <see langword="null"/> without one.
    /// </summary>
    public required Guid? SourceDocumentId { get; init; }
}

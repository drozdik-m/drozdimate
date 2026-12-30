using Drozdimate.Business.Api.Projects.Documents;

namespace Drozdimate.Business.Api.Projects.Export;

/// <summary>
/// One document of a project.
/// </summary>
public class ExportDocumentModel
{
    /// <summary>
    /// Gets the document id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the name.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets whether the document is current or outdated.
    /// </summary>
    public required ProjectDocumentStateModel State { get; init; }

    /// <summary>
    /// Gets the short description, as Markdown; empty when there is none.
    /// </summary>
    public required string ShortDescription { get; init; } = string.Empty;

    /// <summary>
    /// Gets where the document came from; empty when nobody entered it.
    /// </summary>
    public required string Origin { get; init; } = string.Empty;

    /// <summary>
    /// Gets when the document was changed last.
    /// </summary>
    public required DateTimeOffset LastChangedAt { get; init; }

    /// <summary>
    /// Gets the content, as Markdown; <see langword="null"/> when it was not asked for, and for an outdated document.
    /// </summary>
    public required string? Content { get; init; }
}

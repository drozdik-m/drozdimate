namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// One document of a project with its content.
/// </summary>
public class ProjectDocumentModel
{
    /// <summary>
    /// Gets the document id.
    /// </summary>
    public required Guid Id { get; init; }

    /// <summary>
    /// Gets the name, unique within the project.
    /// </summary>
    public required string Name { get; init; } = string.Empty;

    /// <summary>
    /// Gets the short description, as Markdown; empty when the document has none.
    /// </summary>
    public required string ShortDescription { get; init; } = string.Empty;

    /// <summary>
    /// Gets where the document came from; empty when nobody entered it.
    /// </summary>
    public required string Origin { get; init; } = string.Empty;

    /// <summary>
    /// Gets the content, as Markdown; empty when the document has none.
    /// </summary>
    public required string Content { get; init; } = string.Empty;

    /// <summary>
    /// Gets whether the document is current or outdated.
    /// </summary>
    public required ProjectDocumentStateModel State { get; init; }

    /// <summary>
    /// Gets the place in the project's order, from 1 to the number of documents.
    /// </summary>
    public required int Position { get; init; }

    /// <summary>
    /// Gets when the document was added, its texts were saved or its state was changed, whichever was last.
    /// </summary>
    public required DateTimeOffset LastChangedAt { get; init; }

    /// <summary>
    /// Gets the member who made that change: the display name, or the e-mail address of a person without one.
    /// </summary>
    public required string LastChangedBy { get; init; } = string.Empty;

    /// <summary>
    /// Gets the version of the texts. Saves of the texts and deletes send it back; the server refuses them with
    /// <see cref="ProjectDocumentErrorCodes.DocumentChanged"/> when someone saved the texts in between.
    /// </summary>
    public required Guid Version { get; init; }
}

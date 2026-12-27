namespace Drozdimate.Business.Api.Projects.Documents;

/// <summary>
/// All documents of a project in their order, with the list version.
/// </summary>
public class ProjectDocumentsModel
{
    /// <summary>
    /// Gets the version of the list. Moves send it back; the server refuses a move with
    /// <see cref="ProjectDocumentErrorCodes.DocumentsChanged"/> when someone added, deleted or moved a document in between.
    /// </summary>
    public required Guid Version { get; init; }

    /// <summary>
    /// Gets the documents, ordered by <see cref="ProjectDocumentListModel.Position"/>.
    /// </summary>
    public required IReadOnlyList<ProjectDocumentListModel> Items { get; init; } = [];
}

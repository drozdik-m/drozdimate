namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// The texts of a document: what a person enters to add a document or to change one.
/// </summary>
/// <remarks>
/// It holds only valid values, so it has no rules of its own. The rules that span documents, such as unique names, belong to <see cref="Project"/>.
/// </remarks>
/// <param name="Name">The document's name.</param>
/// <param name="ShortDescription">What the document is about.</param>
/// <param name="Origin">Where the document came from.</param>
/// <param name="Text">The document's content.</param>
public sealed record ProjectDocumentDefinition(
    ProjectDocumentName Name,
    ProjectDocumentShortDescription ShortDescription,
    ProjectDocumentOrigin Origin,
    ProjectDocumentText Text);

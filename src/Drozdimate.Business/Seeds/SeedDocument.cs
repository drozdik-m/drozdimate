using Drozdimate.Domain.Projects.Documents;

namespace Drozdimate.Business.Seeds;

/// <summary>
/// A document of a seeded project.
/// </summary>
/// <param name="Name">The document's name.</param>
/// <param name="ShortDescription">What the document is about; may be empty.</param>
/// <param name="Origin">Where the document came from; may be empty.</param>
/// <param name="Content">The Markdown text; may be empty.</param>
internal sealed record SeedDocument(string Name, string ShortDescription = "", string Origin = "", string Content = "")
{
    /// <summary>
    /// Gets whether the document is current or outdated.
    /// </summary>
    public ProjectDocumentState State { get; init; } = ProjectDocumentState.Current;
}

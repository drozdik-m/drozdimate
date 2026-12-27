using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// The long text of a document, apart from its other values so that lists of documents do not load it.
/// </summary>
public class ProjectDocumentContent : IDomainEntity<Guid>
{
    private ProjectDocumentContent()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the text; may be empty.
    /// </summary>
    public ProjectDocumentText Text { get; private set; } = ProjectDocumentText.Empty;

    /// <summary>
    /// Creates a content.
    /// </summary>
    /// <param name="text">The text.</param>
    /// <returns>The content.</returns>
    internal static ProjectDocumentContent Create(ProjectDocumentText text) => new() { Text = text };

    /// <summary>
    /// Replaces the text.
    /// </summary>
    /// <param name="text">The new text.</param>
    internal void Update(ProjectDocumentText text) => Text = text;
}

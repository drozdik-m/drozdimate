using MartinDrozdik.DDD.Templates;

namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// A named Markdown text with background of a project, such as a brief or a list of requirements.
/// </summary>
/// <remarks>
/// Only <see cref="Project"/> creates and changes documents, so it can keep names unique and positions without gaps.
/// </remarks>
public class ProjectDocument : IDomainEntity<Guid>
{
    /// <summary>
    /// Stands in until EF Core sets the stored change on a document it creates.
    /// </summary>
    private static readonly DocumentChange NotLoadedChange = DocumentChange.Create(DateTimeOffset.MinValue, Guid.CreateVersion7());

    private ProjectDocument()
    {
    }

    /// <inheritdoc />
    public Guid Id { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the document's name, unique within its project.
    /// </summary>
    public ProjectDocumentName Name { get; private set; } = ProjectDocumentName.Empty;

    /// <summary>
    /// Gets what the document is about; may be empty.
    /// </summary>
    public ProjectDocumentShortDescription ShortDescription { get; private set; } = ProjectDocumentShortDescription.Empty;

    /// <summary>
    /// Gets where the document came from; may be empty.
    /// </summary>
    public ProjectDocumentOrigin Origin { get; private set; } = ProjectDocumentOrigin.Empty;

    /// <summary>
    /// Gets whether the document is current or outdated. An outdated one stays readable and is left out of the context for AI.
    /// </summary>
    public ProjectDocumentState State { get; private set; } = ProjectDocumentState.Current;

    /// <summary>
    /// Gets the document's place in the project's order, from 1 to the number of documents.
    /// </summary>
    public int Position { get; private set; }

    /// <summary>
    /// Gets when and by whom the document was added, its texts were saved or its state was changed, whichever was last.
    /// </summary>
    public DocumentChange LastChange { get; private set; } = NotLoadedChange;

    /// <summary>
    /// Gets the version of the document's texts, regenerated when they are saved.
    /// </summary>
    /// <remarks>
    /// The state and the place do not change it, so a person's unsaved edits can still be saved after someone marks or moves the document.
    /// </remarks>
    public Guid ConcurrencyToken { get; private set; } = Guid.CreateVersion7();

    /// <summary>
    /// Gets the document's content; <see langword="null"/> when it was not loaded.
    /// </summary>
    /// <remarks>
    /// Contents are long, so only requests that need them load them.
    /// </remarks>
    public ProjectDocumentContent? Content { get; private set; }

    /// <summary>
    /// Gets the content, for the methods that need it.
    /// </summary>
    /// <exception cref="InvalidOperationException">The content was not loaded.</exception>
    internal ProjectDocumentContent LoadedContent
        => Content ?? throw new InvalidOperationException("The document was loaded without its content.");

    /// <summary>
    /// Creates a current document at a position.
    /// </summary>
    /// <param name="definition">The document's texts.</param>
    /// <param name="position">The document's place in the order.</param>
    /// <param name="change">Who adds it and when.</param>
    /// <returns>The document.</returns>
    internal static ProjectDocument Create(ProjectDocumentDefinition definition, int position, DocumentChange change) => new()
    {
        Name = definition.Name,
        ShortDescription = definition.ShortDescription,
        Origin = definition.Origin,
        Content = ProjectDocumentContent.Create(definition.Text),
        Position = position,
        LastChange = change,
    };

    /// <summary>
    /// Replaces the document's texts and regenerates its version.
    /// </summary>
    /// <param name="definition">The new texts.</param>
    /// <param name="change">Who saves them and when.</param>
    internal void Update(ProjectDocumentDefinition definition, DocumentChange change)
    {
        LoadedContent.Update(definition.Text);
        Name = definition.Name;
        ShortDescription = definition.ShortDescription;
        Origin = definition.Origin;
        LastChange = change;
        ConcurrencyToken = Guid.CreateVersion7();
    }

    /// <summary>
    /// Marks the document as current or outdated; its version stays. The state it already has changes nothing.
    /// </summary>
    /// <param name="state">The new state.</param>
    /// <param name="change">Who marks it and when.</param>
    internal void Mark(ProjectDocumentState state, DocumentChange change)
    {
        if (state == State)
        {
            return;
        }

        State = state;
        LastChange = change;
    }

    /// <summary>
    /// Moves the document to another place in the order; its version and last change stay.
    /// </summary>
    /// <param name="position">The new place.</param>
    internal void SetPosition(int position) => Position = position;
}

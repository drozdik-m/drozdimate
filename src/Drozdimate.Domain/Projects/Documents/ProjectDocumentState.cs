using MartinDrozdik.DDD.Enumerations;

namespace Drozdimate.Domain.Projects.Documents;

/// <summary>
/// Whether the people of a project can still rely on a document.
/// </summary>
/// <param name="name">The name the state is stored under.</param>
public sealed class ProjectDocumentState(EnumerationName name) : StaticEnumeration<ProjectDocumentState>(name)
{
    /// <summary>
    /// The document is valid. Every new document is current, and only current documents are in the context for AI.
    /// </summary>
    public static readonly ProjectDocumentState Current = new(new EnumerationName("current"));

    /// <summary>
    /// The document is no longer valid, for example because a newer version replaced it. It stays readable.
    /// </summary>
    public static readonly ProjectDocumentState Outdated = new(new EnumerationName("outdated"));
}

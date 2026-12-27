using System.Reflection;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Documents;

namespace Drozdimate.Domain.Tests.Projects.Documents;

/// <summary>
/// Projects with documents, built through the domain, for the tests of documents.
/// </summary>
internal static class DocumentSamples
{
    /// <summary>
    /// The member who adds the documents.
    /// </summary>
    public static readonly Guid Author = Guid.CreateVersion7();

    /// <summary>
    /// Another member, who changes them.
    /// </summary>
    public static readonly Guid Editor = Guid.CreateVersion7();

    /// <summary>
    /// When the documents were added.
    /// </summary>
    public static readonly DateTimeOffset AddedAt = new(2026, 12, 1, 9, 30, 0, TimeSpan.Zero);

    /// <summary>
    /// When they are changed.
    /// </summary>
    public static readonly DateTimeOffset ChangedAt = new(2026, 12, 24, 18, 0, 0, TimeSpan.Zero);

    /// <summary>
    /// Creates the texts of a document.
    /// </summary>
    /// <param name="name">The name.</param>
    /// <param name="shortDescription">The short description.</param>
    /// <param name="origin">The origin.</param>
    /// <param name="content">The content.</param>
    /// <returns>The texts.</returns>
    public static ProjectDocumentDefinition Definition(string name, string shortDescription = "", string origin = "", string content = "") => new(
        ProjectDocumentName.CreateOrThrow(name),
        ProjectDocumentShortDescription.CreateOrThrow(shortDescription),
        ProjectDocumentOrigin.CreateOrThrow(origin),
        ProjectDocumentText.CreateOrThrow(content));

    /// <summary>
    /// Creates a project with documents that have only a name.
    /// </summary>
    /// <param name="names">The names, in their order.</param>
    /// <returns>The project.</returns>
    public static Project ProjectWith(params string[] names)
    {
        var project = Project.Create(ProjectName.CreateOrThrow("Garden 2027"), Author);
        foreach (var name in names)
        {
            project.AddDocument(Definition(name), Author, AddedAt);
        }

        return project;
    }

    /// <summary>
    /// Gets the documents of a project whose documents are loaded.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <returns>The documents in their order.</returns>
    public static IReadOnlyList<ProjectDocument> DocumentsOf(Project project)
        => [.. project.Documents ?? throw new InvalidOperationException("The documents are not loaded.")];

    /// <summary>
    /// Finds a document by its name.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="name">The name.</param>
    /// <returns>The document.</returns>
    public static ProjectDocument Find(Project project, string name) => DocumentsOf(project).Single(e => e.Name.Value == name);

    /// <summary>
    /// Gets the names in the project's order.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <returns>The names.</returns>
    public static IEnumerable<string> Names(Project project) => DocumentsOf(project).Select(e => e.Name.Value);

    /// <summary>
    /// Asserts that positions run from 1 without gaps.
    /// </summary>
    /// <param name="project">The project.</param>
    public static void AssertPositionsWithoutGaps(Project project)
        => Assert.Equal(Enumerable.Range(1, DocumentsOf(project).Count), DocumentsOf(project).Select(e => e.Position));

    /// <summary>
    /// Makes a project look as if a query had not included its documents.
    /// </summary>
    /// <param name="project">The project.</param>
    public static void ForgetDocuments(Project project)
        => typeof(Project).GetField("_documents", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(project, null);

    /// <summary>
    /// Makes a document look as if a query had not included its content.
    /// </summary>
    /// <param name="document">The document.</param>
    public static void ForgetContent(ProjectDocument document)
        => typeof(ProjectDocument).GetProperty(nameof(ProjectDocument.Content))!.SetValue(document, null);
}

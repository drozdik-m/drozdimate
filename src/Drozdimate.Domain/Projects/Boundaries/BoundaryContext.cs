using System.Text;
using Drozdimate.Domain.Projects.Documents;

namespace Drozdimate.Domain.Projects.Boundaries;

/// <summary>
/// The boundaries of a project as a part of its <see cref="ProjectContext"/>.
/// </summary>
/// <remarks>
/// The beginning of a line alone tells what it is: a heading, a statement, its source or a part of its description.
/// So no text can be mistaken for another boundary, a heading or the mark of a document.
/// </remarks>
internal static class BoundaryContext
{
    /// <summary>
    /// Appends the groups that have boundaries, each with its explanation.
    /// </summary>
    /// <param name="text">The context so far.</param>
    /// <param name="boundaries">The boundaries, type by type and each type in its order; at least one.</param>
    /// <param name="documents">All documents of the project, for the names of the sources.</param>
    public static void Append(StringBuilder text, IReadOnlyList<ProjectBoundary> boundaries, IEnumerable<ProjectDocument> documents)
    {
        var documentsById = documents.ToDictionary(e => e.Id);

        ProjectContext.AppendLine(text, "# Boundaries");
        foreach (var group in boundaries.GroupBy(e => e.Type))
        {
            ProjectContext.AppendLine(text);
            ProjectContext.AppendLine(text, $"## {group.Key.Heading}");
            ProjectContext.AppendLine(text);
            ProjectContext.AppendLine(text, group.Key.Explanation);
            ProjectContext.AppendLine(text);
            foreach (var boundary in group)
            {
                AppendBoundary(text, boundary, boundary.SourceDocumentId is { } id ? documentsById[id] : null);
            }
        }
    }

    private static void AppendBoundary(StringBuilder text, ProjectBoundary boundary, ProjectDocument? source)
    {
        ProjectContext.AppendLine(text, $"- {boundary.Text.Value}");
        if (source is not null)
        {
            // The mark stands before the name, because a document could be named like it
            var label = source.State == ProjectDocumentState.Outdated ? "Source (outdated)" : "Source";
            ProjectContext.AppendLine(text, $"  {label}: {source.Name.Value}");
        }

        if (boundary.Description.Value.Length > 0)
        {
            foreach (var line in LineBreaks.Split(boundary.Description.Value))
            {
                ProjectContext.AppendLine(text, line.Length > 0 ? $"  > {line}" : "  >");
            }
        }
    }
}

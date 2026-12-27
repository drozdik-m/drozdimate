using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Tests.Projects.Documents;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

/// <summary>
/// Projects with boundaries, built through the domain, for the tests of boundaries.
/// </summary>
internal static class BoundarySamples
{
    /// <summary>
    /// Creates a project without boundaries that has the documents "Brief" and "Glossary".
    /// </summary>
    /// <returns>The project.</returns>
    public static Project EmptyProject() => DocumentSamples.ProjectWith("Brief", "Glossary");

    /// <summary>
    /// Creates a project with boundaries of all types: C1 to C3, A1 to A3 and E1 to E3.
    /// </summary>
    /// <returns>The project.</returns>
    public static Project ProjectWithAllTypes()
    {
        var project = EmptyProject();
        Add(project, BoundaryType.Constraint, "C1", "C2", "C3");
        Add(project, BoundaryType.Assumption, "A1", "A2", "A3");
        Add(project, BoundaryType.Exclusion, "E1", "E2", "E3");
        return project;
    }

    /// <summary>
    /// Adds boundaries in one step.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="type">The type.</param>
    /// <param name="texts">The texts, in their order.</param>
    /// <returns>The new boundaries.</returns>
    public static IReadOnlyList<ProjectBoundary> Add(Project project, BoundaryType type, params string[] texts)
        => project.AddBoundaries(type, [.. texts.Select(BoundaryText.CreateOrThrow)]);

    /// <summary>
    /// Adds boundaries until the project has a number of them.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="type">The type of the new ones.</param>
    /// <param name="total">How many the project has afterwards.</param>
    public static void FillUpTo(Project project, BoundaryType type, int total)
        => Add(project, type, [.. Enumerable.Range(1, total - ListOf(project).Boundaries.Count()).Select(e => $"Filler {e}")]);

    /// <summary>
    /// Gets the list of a project whose boundaries are loaded.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <returns>The list.</returns>
    public static BoundaryList ListOf(Project project)
        => project.BoundaryList ?? throw new InvalidOperationException("The boundaries are not loaded.");

    /// <summary>
    /// Finds a boundary by its text.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="text">The text.</param>
    /// <returns>The boundary.</returns>
    public static ProjectBoundary Find(Project project, string text) => ListOf(project).Boundaries.Single(e => e.Text.Value == text);

    /// <summary>
    /// Finds a document by its name.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="name">The name.</param>
    /// <returns>The document.</returns>
    public static ProjectDocument Document(Project project, string name) => DocumentSamples.Find(project, name);

    /// <summary>
    /// Makes a document the source of a boundary.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="text">The text of the boundary.</param>
    /// <param name="documentName">The name of the document.</param>
    /// <returns>The boundary.</returns>
    public static ProjectBoundary SetSource(Project project, string text, string documentName)
    {
        var boundary = Find(project, text);
        return project.SetBoundarySource(boundary.Id, Document(project, documentName).Id, boundary.ConcurrencyToken);
    }

    /// <summary>
    /// Gets the texts of one type in their order.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="type">The type.</param>
    /// <returns>The texts.</returns>
    public static IEnumerable<string> Texts(Project project, BoundaryType type)
        => ListOf(project).Boundaries.Where(e => e.Type == type).Select(e => e.Text.Value);

    /// <summary>
    /// Asserts the texts of all types, and that the positions of each type run from 1 without gaps.
    /// </summary>
    /// <param name="project">The project.</param>
    /// <param name="constraints">The constraints, separated by spaces.</param>
    /// <param name="assumptions">The assumptions, separated by spaces.</param>
    /// <param name="exclusions">The exclusions, separated by spaces.</param>
    public static void AssertBoundaries(Project project, string constraints, string assumptions, string exclusions)
    {
        Assert.Equal(constraints, string.Join(' ', Texts(project, BoundaryType.Constraint)));
        Assert.Equal(assumptions, string.Join(' ', Texts(project, BoundaryType.Assumption)));
        Assert.Equal(exclusions, string.Join(' ', Texts(project, BoundaryType.Exclusion)));
        AssertPositionsWithoutGaps(project);
    }

    /// <summary>
    /// Asserts that the positions of each type run from 1 without gaps.
    /// </summary>
    /// <param name="project">The project.</param>
    public static void AssertPositionsWithoutGaps(Project project)
    {
        foreach (var positions in ListOf(project).Boundaries.GroupBy(e => e.Type, e => e.Position))
        {
            Assert.Equal(Enumerable.Range(1, positions.Count()), positions);
        }
    }

    /// <summary>
    /// Makes a project look as if a query had not included its boundaries.
    /// </summary>
    /// <param name="project">The project.</param>
    public static void ForgetBoundaries(Project project)
        => typeof(Project).GetProperty(nameof(Project.BoundaryList))!.SetValue(project, null);
}

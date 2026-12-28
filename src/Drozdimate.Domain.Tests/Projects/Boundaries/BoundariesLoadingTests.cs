using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Documents;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

/// <summary>
/// A project loaded without its boundaries, or without the documents they refer to, refuses the work instead of treating what is missing as empty.
/// </summary>
public class BoundariesLoadingTests
{
    /// <summary>
    /// Gets every method of <see cref="Project"/> that needs the boundaries.
    /// </summary>
    public static TheoryData<string> MethodsWithBoundaries =>
    [
        nameof(Project.AddBoundaries),
        nameof(Project.ChangeBoundaryText),
        nameof(Project.DescribeBoundary),
        nameof(Project.SetBoundarySource),
        nameof(Project.MoveBoundary),
        nameof(Project.ChangeBoundaryType),
        nameof(Project.DuplicateBoundary),
        nameof(Project.RemoveBoundary),
        nameof(Project.RestoreBoundary),
        nameof(Project.RemoveDocument),
        nameof(Project.ComposeContext),
    ];

    /// <summary>
    /// Gets every method on boundaries that needs the documents too.
    /// </summary>
    public static TheoryData<string> MethodsWithDocuments =>
    [
        nameof(Project.SetBoundarySource),
        nameof(Project.RestoreBoundary),
        nameof(Project.ComposeContext),
    ];

    [Theory]
    [MemberData(nameof(MethodsWithBoundaries))]
    public void Without_the_boundaries_the_method_throws_and_changes_nothing(string method)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var act = Call(project, method);
        BoundarySamples.ForgetBoundaries(project);

        // Act & Assert
        Assert.Throws<InvalidOperationException>(act);
        Assert.Equal(["Brief", "Glossary"], DocumentSamples.Names(project));
    }

    [Theory]
    [MemberData(nameof(MethodsWithDocuments))]
    public void Without_the_documents_the_method_throws_and_changes_nothing(string method)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var act = Call(project, method);
        DocumentSamples.ForgetDocuments(project);

        // Act & Assert
        Assert.Throws<InvalidOperationException>(act);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    private static Action Call(Project project, string method)
    {
        var boundary = BoundarySamples.Find(project, "C1");
        var document = BoundarySamples.Document(project, "Brief");
        return method switch
        {
            nameof(Project.AddBoundaries) => () => BoundarySamples.Add(project, BoundaryType.Constraint, "C4"),
            nameof(Project.ChangeBoundaryText) => () => project.ChangeBoundaryText(boundary.Id, BoundaryText.CreateOrThrow("New"), boundary.ConcurrencyToken),
            nameof(Project.DescribeBoundary) => () => project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow("New"), boundary.ConcurrencyToken),
            nameof(Project.MoveBoundary) => () => project.MoveBoundary(boundary.Id, BoundaryType.Exclusion, afterBoundaryId: null),
            nameof(Project.ChangeBoundaryType) => () => project.ChangeBoundaryType(boundary.Id, BoundaryType.Exclusion),
            nameof(Project.DuplicateBoundary) => () => project.DuplicateBoundary(boundary.Id),
            nameof(Project.RemoveBoundary) => () => project.RemoveBoundary(boundary.Id),
            nameof(Project.RestoreBoundary) => () => project.RestoreBoundary(new DeletedBoundary(BoundaryType.Constraint, [], boundary.Text, boundary.Description, document.Id, [])),
            nameof(Project.SetBoundarySource) => () => project.SetBoundarySource(boundary.Id, document.Id, boundary.ConcurrencyToken),
            nameof(Project.RemoveDocument) => () => project.RemoveDocument(document.Id, document.ConcurrencyToken),
            nameof(Project.ComposeContext) => () => project.ComposeContext(),
            _ => throw new ArgumentOutOfRangeException(nameof(method), method, "Unknown method."),
        };
    }
}

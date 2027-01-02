using System.Text.Json;
using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Documents;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.Variants;
using static Drozdimate.Domain.Tests.Projects.Summary.SummarySamples;

namespace Drozdimate.Domain.Tests.Projects.Summary;

/// <summary>
/// What the calculation of the summary needs, and that it only reads.
/// </summary>
public class SummaryLoadingTests
{
    [Theory]
    [InlineData("work breakdown")]
    [InlineData("risks")]
    [InlineData("boundaries")]
    [InlineData("documents")]
    [InlineData("modules and variants")]
    public void A_project_without_one_of_its_parts_is_refused_by_name(string part)
    {
        // Arrange: EF leaves a part null when a query does not include it
        var project = FinishedProject();
        Action<Project> forget = part switch
        {
            "work breakdown" => RiskSamples.ForgetWorkItems,
            "risks" => RiskSamples.ForgetRisks,
            "boundaries" => BoundarySamples.ForgetBoundaries,
            "modules and variants" => VariantSamples.ForgetPlan,
            _ => DocumentSamples.ForgetDocuments,
        };
        forget(project);

        // Act
        var exception = Assert.Throws<InvalidOperationException>(() => project.CalculateSummary());

        // Assert
        Assert.Contains($"without its {part}", exception.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void The_contents_of_the_documents_are_not_needed()
    {
        // Arrange
        var project = FinishedProject();
        project.AddDocument(DocumentSamples.Definition("Brief"), DocumentSamples.Author, DocumentSamples.AddedAt);
        DocumentSamples.ForgetContent(DocumentSamples.Find(project, "Brief"));

        // Act & Assert
        Assert.Empty(project.CalculateSummary().Todos);
    }

    [Fact]
    public void The_calculation_changes_nothing_in_the_project()
    {
        // Arrange
        var project = FinishedProject();
        var before = JsonSerializer.Serialize(project);

        // Act
        project.CalculateSummary();

        // Assert
        Assert.Equal(before, JsonSerializer.Serialize(project));
    }
}

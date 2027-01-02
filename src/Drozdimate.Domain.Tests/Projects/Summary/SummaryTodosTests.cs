using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Documents;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.Summary;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.Documents;
using static Drozdimate.Domain.Tests.Projects.Summary.SummarySamples;
using static Drozdimate.Domain.Tests.Projects.Variants.VariantSamples;

namespace Drozdimate.Domain.Tests.Projects.Summary;

/// <summary>
/// What is left to do before the final numbers are sent (specs/015-project-summary, FR-012).
/// </summary>
public class SummaryTodosTests
{
    [Fact]
    public void A_finished_project_has_nothing_left_to_do()
    {
        // Act & Assert
        Assert.Empty(FinishedProject().CalculateSummary().Todos);
    }

    [Fact]
    public void Work_items_without_an_estimate_are_counted()
    {
        // Arrange
        var project = FinishedProject();
        AddItem(project, 1, "B");
        AddItem(project, 1, "C");

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.EstimateWorkItems, 2, 3));
    }

    [Fact]
    public void Areas_without_work_items_are_counted_unless_their_target_is_0()
    {
        // Arrange
        var project = ProjectWith(97, 3, 0);
        AddItem(project, 1, "A", 1000, 1000, 1000);
        Finish(project);

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.FillAreas, 1));
    }

    [Fact]
    public void Risks_that_are_not_rated_are_counted()
    {
        // Arrange
        var project = FinishedProject();
        AddRisk(project, "R2");

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.RateRisks, 1, 2));
    }

    [Fact]
    public void Target_shares_that_do_not_total_100_percent_name_their_total()
    {
        // Arrange
        var project = ProjectWith(90);
        AddItem(project, 1, "A", 1000, 1000, 1000);
        Finish(project);

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.CompleteShares, 90));
    }

    [Fact]
    public void A_project_without_areas_has_a_share_total_of_0()
    {
        // Arrange
        var project = ProjectWith();
        Finish(project);

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.CompleteShares, 0));
    }

    [Fact]
    public void Areas_far_off_their_target_are_counted()
    {
        // Arrange
        var project = ProjectWith(50, 50);
        AddItem(project, 1, "A", 700, 700, 700);
        AddItem(project, 2, "B", 300, 300, 300);
        Finish(project);

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.CheckAreasFarOff, 2));
    }

    [Fact]
    public void Work_items_that_stand_out_are_counted()
    {
        // Arrange
        var project = FinishedProject();
        AddItem(project, 1, "B", 10, 20, 80);

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.CheckWorkItems, 1));
    }

    [Fact]
    public void Medium_and_high_risks_without_a_response_are_counted()
    {
        // Arrange
        var project = FinishedProject();
        AddRisk(project, "Medium", "possible", "moderate");
        AddRisk(project, "High", "likely", "severe");
        AddRisk(project, "Low", "rare", "minor");

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.RespondToRisks, 2));
    }

    [Fact]
    public void A_project_without_risks_or_exclusions_says_so()
    {
        // Act & Assert
        Assert.Equal([new SummaryTodo(SummaryTodoKind.AddRisks, 0), new SummaryTodo(SummaryTodoKind.AddExclusions, 0)], ProjectOf1000().CalculateSummary().Todos);
    }

    [Fact]
    public void Assumptions_are_counted_and_constraints_are_not()
    {
        // Arrange
        var project = FinishedProject();
        BoundarySamples.Add(project, BoundaryType.Assumption, "A1", "A2");
        BoundarySamples.Add(project, BoundaryType.Constraint, "C1");

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.ConfirmAssumptions, 2));
    }

    [Fact]
    public void Boundaries_with_an_outdated_source_are_counted()
    {
        // Arrange: E1 has a source that is outdated, C1 one that is current
        var project = FinishedProject();
        project.AddDocument(DocumentSamples.Definition("Old"), DocumentSamples.Author, DocumentSamples.AddedAt);
        project.AddDocument(DocumentSamples.Definition("New"), DocumentSamples.Author, DocumentSamples.AddedAt);
        BoundarySamples.Add(project, BoundaryType.Constraint, "C1");
        BoundarySamples.SetSource(project, "E1", "Old");
        BoundarySamples.SetSource(project, "C1", "New");
        project.MarkDocument(DocumentSamples.Find(project, "Old").Id, ProjectDocumentState.Outdated, DocumentSamples.Editor, DocumentSamples.ChangedAt);

        // Act & Assert
        AssertOnly(project, new SummaryTodo(SummaryTodoKind.CheckOutdatedSources, 1));
    }

    [Fact]
    public void All_kinds_are_listed_in_their_order()
    {
        // Arrange: everything but "no risks", which excludes three others
        var project = ProjectWith(50, 40);
        AddItem(project, 1, "A", 10, 20, 80);
        AddItem(project, 1, "B");
        AddRisk(project, "R1");
        AddRisk(project, "R2", "likely", "severe");
        BoundarySamples.Add(project, BoundaryType.Assumption, "A1");
        AddModules(project, "M1");

        // Act
        var kinds = project.CalculateSummary().Todos.Select(e => e.Kind).ToList();

        // Assert
        Assert.Equal(
            [
                SummaryTodoKind.EstimateWorkItems,
                SummaryTodoKind.FillAreas,
                SummaryTodoKind.RateRisks,
                SummaryTodoKind.CompleteShares,
                SummaryTodoKind.CheckWorkItems,
                SummaryTodoKind.RespondToRisks,
                SummaryTodoKind.ConfirmAssumptions,
                SummaryTodoKind.AddExclusions,
                SummaryTodoKind.DescribeModules,
            ],
            kinds);
        Assert.Equal(SummaryTodoKind.GetAll().Where(kinds.Contains), kinds);
    }

    [Fact]
    public void Modules_without_a_description_are_counted_whatever_the_variant_contains()
    {
        // Arrange
        var project = FinishedProject();
        AddModules(project, "M1", "M2", "M3");
        project.DescribeModule(Module(project, "M1").Id, ModuleDescription.CreateOrThrow("What it contains"), Module(project, "M1").ConcurrencyToken);
        var variant = AddVariant(project, "V", "M2");

        // Act & Assert
        var expected = new SummaryTodo(SummaryTodoKind.DescribeModules, 2);
        AssertOnly(project, expected);
        Assert.Equal([expected], project.CalculateSummary(variant.Id).Todos);
    }

    [Fact]
    public void The_entries_of_the_variant_are_counted_and_four_kinds_look_at_the_whole_project()
    {
        // Arrange: in the variant, area 2 has no work, and there are no risks and no exclusions
        var project = ProjectWith(50, 40);
        AddItem(project, 1, "A", 1000, 1000, 1000);
        AddItem(project, 2, "B");
        AddRisk(project, "R1");
        BoundarySamples.Add(project, BoundaryType.Exclusion, "E1");
        AddModules(project, "M1");
        var moduleId = Module(project, "M1").Id;
        project.DescribeModule(moduleId, ModuleDescription.CreateOrThrow("What it contains"), Module(project, "M1").ConcurrencyToken);
        var item = project.WorkBreakdown!.Items.Single(e => e.Name.Value == "B");
        project.AssignWorkItem(item.Id, moduleId, item.ModuleConcurrencyToken);
        AssignRisk(project, "R1", "M1");
        AssignBoundary(project, BoundarySamples.Find(project, "E1"), "M1");
        var variant = AddVariant(project, "V");

        // Act & Assert
        Assert.Equal([new SummaryTodo(SummaryTodoKind.CompleteShares, 90)], project.CalculateSummary(variant.Id).Todos);
        Assert.Equal(
            [
                new SummaryTodo(SummaryTodoKind.EstimateWorkItems, 1, 2),
                new SummaryTodo(SummaryTodoKind.RateRisks, 1, 1),
                new SummaryTodo(SummaryTodoKind.CompleteShares, 90),
            ],
            project.CalculateSummary().Todos);
    }

    private static void Finish(Project project)
    {
        var risk = AddRisk(project, "R1", "possible", "major");
        project.RespondToRisk(risk.Id, RiskResponse.Reduce, risk.ConcurrencyToken);
        BoundarySamples.Add(project, BoundaryType.Exclusion, "E1");
    }

    private static void AssertOnly(Project project, SummaryTodo expected) => Assert.Equal([expected], project.CalculateSummary().Todos);
}

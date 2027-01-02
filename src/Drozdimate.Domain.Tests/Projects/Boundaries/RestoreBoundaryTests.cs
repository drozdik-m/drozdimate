using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Variants;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.Variants;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Boundaries;

public class RestoreBoundaryTests
{
    [Theory]
    [InlineData("A1")]
    [InlineData("A2")]
    [InlineData("A3")]
    public void The_boundary_returns_to_its_place_with_its_content_and_a_new_id(string text)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var boundary = BoundarySamples.SetSource(project, text, "Brief");
        project.DescribeBoundary(boundary.Id, BoundaryDescription.CreateOrThrow("Why"), boundary.ConcurrencyToken);
        VariantSamples.AddModules(project, "M1");
        VariantSamples.AssignBoundary(project, boundary, "M1");
        var deleted = project.RemoveBoundary(boundary.Id);
        var listVersion = BoundarySamples.ListOf(project).ConcurrencyToken;

        // Act
        var restored = project.RestoreBoundary(deleted);

        // Assert
        Assert.Equal((false, false), (restored.SourceRemoved, restored.ModuleRemoved));
        Assert.NotEqual(boundary.Id, restored.Boundary.Id);
        Assert.NotEqual(boundary.ModuleConcurrencyToken, restored.Boundary.ModuleConcurrencyToken);
        Assert.Equal(
            (boundary.Type, boundary.Position, boundary.Text, boundary.Description, boundary.SourceDocumentId, boundary.ModuleId),
            (restored.Boundary.Type, restored.Boundary.Position, restored.Boundary.Text, restored.Boundary.Description, restored.Boundary.SourceDocumentId, restored.Boundary.ModuleId));
        Assert.NotEqual(listVersion, BoundarySamples.ListOf(project).ConcurrencyToken);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void It_follows_the_nearest_former_neighbor_that_is_still_in_the_group()
    {
        // Arrange: of the neighbors A3, A2 and A1, one is deleted and one is in another group
        var project = BoundarySamples.ProjectWithAllTypes();
        var deleted = project.RemoveBoundary(BoundarySamples.Add(project, BoundaryType.Assumption, "A4")[0].Id);
        BoundarySamples.Add(project, BoundaryType.Assumption, "A5");
        project.RemoveBoundary(BoundarySamples.Find(project, "A3").Id);
        project.ChangeBoundaryType(BoundarySamples.Find(project, "A2").Id, BoundaryType.Constraint);

        // Act
        project.RestoreBoundary(deleted);

        // Assert
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3 A2", "A1 A4 A5", "E1 E2 E3");
    }

    [Fact]
    public void Without_a_former_neighbor_it_takes_the_first_place()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var deleted = project.RemoveBoundary(BoundarySamples.Find(project, "E2").Id);
        project.RemoveBoundary(BoundarySamples.Find(project, "E1").Id);

        // Act
        project.RestoreBoundary(deleted);

        // Assert
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E2 E3");
    }

    [Fact]
    public void Neighbors_deleted_one_after_another_return_in_any_order()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var first = project.RemoveBoundary(BoundarySamples.Find(project, "C1").Id);
        var second = project.RemoveBoundary(BoundarySamples.Find(project, "C2").Id);

        // Act
        project.RestoreBoundary(second);
        project.RestoreBoundary(first);

        // Assert
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Fact]
    public void A_source_that_was_deleted_is_left_out_and_reported()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var deleted = project.RemoveBoundary(BoundarySamples.SetSource(project, "C2", "Brief").Id);
        var brief = BoundarySamples.Document(project, "Brief");
        project.RemoveDocument(brief.Id, brief.ConcurrencyToken);

        // Act
        var restored = project.RestoreBoundary(deleted);

        // Assert
        Assert.True(restored.SourceRemoved);
        Assert.Null(restored.Boundary.SourceDocumentId);
        BoundarySamples.AssertBoundaries(project, "C1 C2 C3", "A1 A2 A3", "E1 E2 E3");
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void A_module_that_is_gone_or_of_another_project_is_left_out_and_reported(bool isFromAnotherProject)
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        VariantSamples.AddModules(project, "M1");
        var deleted = project.RemoveBoundary(VariantSamples.AssignBoundary(project, BoundarySamples.Find(project, "C2"), "M1").Id);
        if (isFromAnotherProject)
        {
            deleted = deleted with { ModuleId = VariantSamples.PlanOf(VariantSamples.TreeWithModules().Project).Modules.First().Id };
        }
        else
        {
            project.RemoveModule(VariantSamples.Module(project, "M1").Id, new ModuleEntryCounts(0, 0, 0));
        }

        // Act
        var restored = project.RestoreBoundary(deleted);

        // Assert
        Assert.Equal((false, true), (restored.SourceRemoved, restored.ModuleRemoved));
        Assert.Null(restored.Boundary.ModuleId);
    }

    [Fact]
    public void At_the_limit_it_is_refused()
    {
        // Arrange
        var project = BoundarySamples.ProjectWithAllTypes();
        var deleted = project.RemoveBoundary(BoundarySamples.Find(project, "C1").Id);
        BoundarySamples.FillUpTo(project, BoundaryType.Exclusion, total: BoundaryList.MaxBoundaries);

        // Act
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.RestoreBoundary(deleted));

        // Assert
        Assert.Equal(BoundaryList.LimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal(["C2", "C3"], BoundarySamples.Texts(project, BoundaryType.Constraint));
    }

    [Fact]
    public void The_copy_holds_every_property_of_a_boundary()
    {
        // Arrange: the id and the versions are new after a restore, and the position follows from the neighbors
        string[] notCopied = [nameof(ProjectBoundary.Id), nameof(ProjectBoundary.ConcurrencyToken), nameof(ProjectBoundary.ModuleConcurrencyToken), nameof(ProjectBoundary.Position)];

        // Act
        var copied = typeof(DeletedBoundary).GetProperties().Select(e => e.Name).Except([nameof(DeletedBoundary.PreviousBoundaryIds), nameof(DeletedBoundary.LinkedRiskIds)]);

        // Assert: a property missing here would be lost by an undo
        Assert.Equal(typeof(ProjectBoundary).GetProperties().Select(e => e.Name).Except(notCopied).Order(), copied.Order());
    }

    [Fact]
    public void The_links_of_risks_return_with_the_new_id_and_keep_the_versions()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var (first, second) = (RiskSamples.LinkBoundary(project, "R1", "A1"), RiskSamples.LinkBoundary(project, "R3", "A1"));
        var versions = (first.ConcurrencyToken, second.ConcurrencyToken);
        var deleted = project.RemoveBoundary(BoundarySamples.Find(project, "A1").Id);

        // Act
        var restored = project.RestoreBoundary(deleted);

        // Assert
        Assert.Equal((restored.Boundary.Id, restored.Boundary.Id), (first.BoundaryId, second.BoundaryId));
        Assert.Equal(versions, (first.ConcurrencyToken, second.ConcurrencyToken));
    }

    [Fact]
    public void A_risk_that_is_gone_or_has_another_link_by_then_is_left_alone()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var (gone, relinked, waiting) = (RiskSamples.LinkBoundary(project, "R1", "A1"), RiskSamples.LinkBoundary(project, "R2", "A1"), RiskSamples.LinkBoundary(project, "R3", "A1"));
        var deleted = project.RemoveBoundary(BoundarySamples.Find(project, "A1").Id);
        project.RemoveRisk(gone.Id);
        RiskSamples.LinkBoundary(project, "R2", "E1");

        // Act
        var restored = project.RestoreBoundary(deleted);

        // Assert
        Assert.Equal((BoundarySamples.Find(project, "E1").Id, restored.Boundary.Id), (relinked.BoundaryId, waiting.BoundaryId));
        RiskSamples.AssertRisks(project, "R2 R3");
    }
}

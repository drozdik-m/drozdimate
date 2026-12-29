using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Tests.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects;

public class ProjectWarrantyTests
{
    private static Warranty Changed { get; } = Warranty.CreateOrThrow(30);

    [Fact]
    public void A_new_project_has_the_default_warranty()
    {
        // Act
        var project = Project.Create(ProjectName.CreateOrThrow("Garden"), Guid.NewGuid());

        // Assert
        Assert.Equal(Warranty.Default, project.Warranty);
        Assert.NotEqual(Guid.Empty, project.WarrantyConcurrencyToken);
    }

    [Fact]
    public void The_warranty_is_stored_with_a_new_version_and_nothing_else_changes()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        tree.SetEstimate("A1a", WorkItemTree.Estimate(10, 20, 60));
        var project = tree.Project;
        RiskSamples.Rate(project, "R1", "possible", "major");
        var warrantyVersion = project.WarrantyConcurrencyToken;
        var versions = VersionsOf(project);
        var (effort, reserve) = (project.CalculateEffort(), project.CalculateRiskReserve());

        // Act
        project.ChangeWarranty(Changed, warrantyVersion);

        // Assert
        Assert.Equal(Changed, project.Warranty);
        Assert.NotEqual(warrantyVersion, project.WarrantyConcurrencyToken);
        Assert.Equal(versions, VersionsOf(project));
        Assert.Equal(EstimationSettings.Default, project.EstimationSettings);

        // With nothing estimated, equal totals would prove nothing
        Assert.NotNull(effort.Effort);
        Assert.NotNull(reserve.Effort);
        Assert.Equal((effort, reserve), (project.CalculateEffort(), project.CalculateRiskReserve()));
    }

    [Fact]
    public void An_outdated_version_is_a_conflict_and_changes_nothing()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        var outdated = project.WarrantyConcurrencyToken;
        project.ChangeWarranty(Changed, outdated);
        var version = project.WarrantyConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.ChangeWarranty(Warranty.CreateOrThrow(40), outdated));

        // Assert
        Assert.Equal(Project.WarrantyChangedErrorCode, exception.Code?.Key);
        Assert.Equal(Changed, project.Warranty);
        Assert.Equal(version, project.WarrantyConcurrencyToken);
    }

    [Fact]
    public void A_rename_and_changed_estimation_settings_in_between_are_no_conflict()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        var version = project.WarrantyConcurrencyToken;
        var settings = EstimationSettings.Create(ItemCorrelation.CreateOrThrow(0.4m), SpreadDivisor.CreateOrThrow(2.6m), RangeConfidence.CreateOrThrow(95));
        project.Rename(ProjectName.CreateOrThrow("Renamed"), project.ConcurrencyToken);
        project.UpdateEstimationSettings(settings, project.EstimationConcurrencyToken);

        // Act
        project.ChangeWarranty(Changed, version);

        // Assert
        Assert.Equal((Changed, "Renamed", settings), (project.Warranty, project.Name.Value, project.EstimationSettings));
    }

    private static (Guid Project, Guid Areas, Guid Documents, Guid Estimation, Guid? WorkItems, Guid? Risks) VersionsOf(Project project)
        => (project.ConcurrencyToken, project.AreasConcurrencyToken, project.DocumentsConcurrencyToken, project.EstimationConcurrencyToken, project.WorkBreakdown?.ConcurrencyToken, project.RiskList?.ConcurrencyToken);
}

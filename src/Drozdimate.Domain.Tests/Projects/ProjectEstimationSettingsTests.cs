using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Estimation;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects;

public class ProjectEstimationSettingsTests
{
    private static EstimationSettings Changed { get; } = EstimationSettings.Create(
        ItemCorrelation.CreateOrThrow(0.4m),
        SpreadDivisor.CreateOrThrow(2.6m),
        RangeConfidence.CreateOrThrow(95));

    [Fact]
    public void The_settings_are_stored_with_a_new_version_and_nothing_else_changes()
    {
        // Arrange
        var tree = new WorkItemTree("A");
        tree.SetEstimate("A", WorkItemTree.Estimate(1, 2, 6));
        var project = tree.Project;
        var (version, estimationVersion, structureVersion, estimateVersion) = (project.ConcurrencyToken, project.EstimationConcurrencyToken, tree.Breakdown.ConcurrencyToken, tree["A"].EstimateConcurrencyToken);
        var before = project.CalculateEffort().Effort;

        // Act
        project.UpdateEstimationSettings(Changed, estimationVersion);

        // Assert
        var after = project.CalculateEffort().Effort;
        Assert.Equal(Changed, project.EstimationSettings);
        Assert.NotEqual(estimationVersion, project.EstimationConcurrencyToken);
        Assert.Equal((version, structureVersion, estimateVersion), (project.ConcurrencyToken, tree.Breakdown.ConcurrencyToken, tree["A"].EstimateConcurrencyToken));
        Assert.Equal(WorkItemTree.Estimate(1, 2, 6), tree["A"].Estimate);
        Assert.Equal(before?.Expected, after?.Expected);
        Assert.True(after?.High > before?.High);
    }

    [Fact]
    public void An_outdated_version_is_a_conflict_and_changes_nothing()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        var outdated = project.EstimationConcurrencyToken;
        project.UpdateEstimationSettings(Changed, outdated);
        var version = project.EstimationConcurrencyToken;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.UpdateEstimationSettings(EstimationSettings.Default, outdated));

        // Assert
        Assert.Equal(Project.EstimationSettingsChangedErrorCode, exception.Code?.Key);
        Assert.Equal(Changed, project.EstimationSettings);
        Assert.Equal(version, project.EstimationConcurrencyToken);
    }

    [Fact]
    public void A_rename_in_between_is_no_conflict()
    {
        // Arrange
        var project = new WorkItemTree().Project;
        var version = project.EstimationConcurrencyToken;
        project.Rename(ProjectName.CreateOrThrow("Renamed"), project.ConcurrencyToken);

        // Act
        project.UpdateEstimationSettings(Changed, version);

        // Assert
        Assert.Equal(Changed, project.EstimationSettings);
        Assert.Equal("Renamed", project.Name.Value);
    }
}

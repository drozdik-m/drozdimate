using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Risks;

public class AddRisksTests
{
    [Fact]
    public void A_new_project_has_no_risks()
    {
        // Act
        var project = RiskSamples.EmptyTree().Project;

        // Assert
        Assert.Empty(RiskSamples.ListOf(project).Risks);
    }

    [Fact]
    public void One_risk_becomes_the_last_one_and_has_only_a_text()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;

        // Act
        var added = Assert.Single(RiskSamples.Add(project, "R4"));

        // Assert
        Assert.Equal((4, "R4"), (added.Position, added.Text.Value));
        Assert.Equal((RiskDescription.Empty, RiskResponseNote.Empty), (added.Description, added.ResponseNote));
        Assert.Null(added.Rating);
        Assert.Null(added.ImpactMh);
        Assert.Null(added.Response);
        Assert.Null(added.WorkItemId);
        Assert.Null(added.BoundaryId);
        RiskSamples.AssertRisks(project, "R1 R2 R3 R4");
    }

    [Fact]
    public void Several_risks_keep_their_order_also_with_the_same_text()
    {
        // Arrange
        var project = RiskSamples.EmptyTree().Project;
        RiskSamples.Add(project, "R1");

        // Act
        var added = RiskSamples.Add(project, "R2", "R1", "R3");

        // Assert
        Assert.Equal([2, 3, 4], added.Select(e => e.Position));
        RiskSamples.AssertRisks(project, "R1 R2 R1 R3");
    }

    [Fact]
    public void The_version_of_the_list_changes_and_those_of_the_project_stay()
    {
        // Arrange
        var project = RiskSamples.EmptyTree().Project;
        var listVersion = RiskSamples.ListOf(project).ConcurrencyToken;
        Guid[] Versions() =>
        [
            project.ConcurrencyToken,
            project.AreasConcurrencyToken,
            project.DocumentsConcurrencyToken,
            project.EstimationConcurrencyToken,
            project.WorkBreakdown!.ConcurrencyToken,
            project.BoundaryList!.ConcurrencyToken,
        ];
        var projectVersions = Versions();

        // Act
        RiskSamples.Add(project, "R1");

        // Assert
        Assert.NotEqual(listVersion, RiskSamples.ListOf(project).ConcurrencyToken);
        Assert.Equal(projectVersions, Versions());
    }

    [Fact]
    public void The_500th_risk_is_the_last_one_allowed()
    {
        // Arrange
        var project = RiskSamples.EmptyTree().Project;
        RiskSamples.FillUpTo(project, total: 499);

        // Act
        RiskSamples.Add(project, "The 500th");
        var exception = Assert.Throws<BusinessRuleValidationException>(() => RiskSamples.Add(project, "The 501st"));

        // Assert
        Assert.Equal(RiskList.LimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal("A project can have at most 500 risks.", exception.Message);
        Assert.Equal((500, "The 500th"), (RiskSamples.ListOf(project).Risks.Count(), RiskSamples.ListOf(project).Risks.Last().Text.Value));
    }

    [Fact]
    public void Several_risks_beyond_the_limit_change_nothing()
    {
        // Arrange
        var project = RiskSamples.EmptyTree().Project;
        RiskSamples.FillUpTo(project, total: 498);
        var listVersion = RiskSamples.ListOf(project).ConcurrencyToken;

        // Act
        Action act = () => RiskSamples.Add(project, "R1", "R2", "R3");

        // Assert
        Assert.Throws<BusinessRuleValidationException>(act);
        Assert.Equal(498, RiskSamples.ListOf(project).Risks.Count());
        Assert.Equal(listVersion, RiskSamples.ListOf(project).ConcurrencyToken);
    }
}

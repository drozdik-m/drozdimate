using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Risks;

public class MoveRiskTests
{
    [Theory]
    [InlineData("R1", "R2", "R2 R1 R3")]
    [InlineData("R1", "R3", "R2 R3 R1")]
    [InlineData("R2", null, "R2 R1 R3")]
    [InlineData("R2", "R3", "R1 R3 R2")]
    [InlineData("R3", null, "R3 R1 R2")]
    [InlineData("R3", "R1", "R1 R3 R2")]
    public void The_others_make_room_and_the_version_of_the_risk_stays(string text, string? after, string expected)
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var risk = RiskSamples.Find(project, text);
        var (version, listVersion) = (risk.ConcurrencyToken, RiskSamples.ListOf(project).ConcurrencyToken);
        Guid? afterId = after is not null ? RiskSamples.Find(project, after).Id : null;

        // Act
        var moved = project.MoveRisk(risk.Id, afterId);

        // Assert
        Assert.Same(risk, moved);
        Assert.Equal(version, moved.ConcurrencyToken);
        Assert.NotEqual(listVersion, RiskSamples.ListOf(project).ConcurrencyToken);
        RiskSamples.AssertRisks(project, expected);
    }

    [Theory]
    [InlineData("R1", null)]
    [InlineData("R2", "R1")]
    [InlineData("R3", "R2")]
    public void The_same_place_changes_nothing(string text, string? after)
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var listVersion = RiskSamples.ListOf(project).ConcurrencyToken;
        Guid? afterId = after is not null ? RiskSamples.Find(project, after).Id : null;

        // Act
        project.MoveRisk(RiskSamples.Find(project, text).Id, afterId);

        // Assert
        Assert.Equal(listVersion, RiskSamples.ListOf(project).ConcurrencyToken);
        RiskSamples.AssertRisks(project, "R1 R2 R3");
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void A_neighbor_that_is_gone_and_the_risk_itself_refuse_the_move(bool neighborIsGone)
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var risk = RiskSamples.Find(project, "R2");
        var afterId = neighborIsGone ? Guid.CreateVersion7() : risk.Id;

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => project.MoveRisk(risk.Id, afterId));

        // Assert
        Assert.Equal(RiskList.MoveTargetChangedErrorCode, exception.Code?.Key);
        RiskSamples.AssertRisks(project, "R1 R2 R3");
    }

    [Fact]
    public void An_unknown_risk_is_not_found()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.MoveRisk(Guid.CreateVersion7(), afterRiskId: null));
    }
}

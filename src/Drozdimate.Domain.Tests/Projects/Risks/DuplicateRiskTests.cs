using Drozdimate.Domain.Projects.Risks;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Risks;

public class DuplicateRiskTests
{
    [Theory]
    [InlineData("R1", "R1 R1 R2 R3")]
    [InlineData("R2", "R1 R2 R2 R3")]
    [InlineData("R3", "R1 R2 R3 R3")]
    public void The_copy_with_every_value_follows_the_original(string text, string expected)
    {
        // Arrange: no value is a default, so a property that is not copied shows
        var tree = RiskSamples.TreeWithRisks();
        var original = RiskSamples.Complete(tree, text);
        var (position, listVersion) = (original.Position, RiskSamples.ListOf(tree.Project).ConcurrencyToken);

        // Act
        var copy = tree.Project.DuplicateRisk(original.Id);

        // Assert: a property added to a risk later is compared too
        Assert.Equal(RiskSamples.ContentOf(original), RiskSamples.ContentOf(copy));
        Assert.DoesNotContain(null, RiskSamples.ContentOf(copy).Values);
        Assert.Equal((position, position + 1), (original.Position, copy.Position));
        Assert.NotEqual(original.Id, copy.Id);
        Assert.NotEqual(original.ConcurrencyToken, copy.ConcurrencyToken);
        Assert.NotEqual(listVersion, RiskSamples.ListOf(tree.Project).ConcurrencyToken);
        RiskSamples.AssertRisks(tree.Project, expected);
    }

    [Fact]
    public void A_risk_with_only_a_text_gets_a_copy_with_only_a_text()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        var original = RiskSamples.Find(project, "R1");

        // Act
        var copy = project.DuplicateRisk(original.Id);

        // Assert
        Assert.Equal(RiskSamples.ContentOf(original), RiskSamples.ContentOf(copy));
        Assert.Null(copy.Rating);
    }

    [Fact]
    public void The_original_keeps_everything_when_it_is_copied_and_when_the_copy_changes()
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var project = tree.Project;
        var original = RiskSamples.Complete(tree, "R2");
        var (before, version) = (RiskSamples.ContentOf(original), original.ConcurrencyToken);

        // Act
        var copy = project.DuplicateRisk(original.Id);
        project.ChangeRiskText(copy.Id, RiskText.CreateOrThrow("Changed"), copy.ConcurrencyToken);
        project.RateRisk(copy.Id, null, copy.ConcurrencyToken);
        project.LinkRiskToWorkItem(copy.Id, null, copy.ConcurrencyToken);
        project.RemoveRisk(copy.Id);

        // Assert: the same version, so an edit of another member is not refused
        Assert.Equal(before, RiskSamples.ContentOf(original));
        Assert.Equal(version, original.ConcurrencyToken);
        RiskSamples.AssertRisks(project, "R1 R2 R3");
    }

    [Fact]
    public void The_copy_may_fill_the_project_and_one_more_changes_nothing()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;
        RiskSamples.FillUpTo(project, total: RiskList.MaxRisks - 1);
        var original = RiskSamples.Find(project, "R1");

        // Act
        project.DuplicateRisk(original.Id);
        var listVersion = RiskSamples.ListOf(project).ConcurrencyToken;
        var exception = Assert.Throws<BusinessRuleValidationException>(() => project.DuplicateRisk(original.Id));

        // Assert
        Assert.Equal(RiskList.LimitReachedErrorCode, exception.Code?.Key);
        Assert.Equal(listVersion, RiskSamples.ListOf(project).ConcurrencyToken);
        Assert.Equal(Enumerable.Range(1, RiskList.MaxRisks), RiskSamples.ListOf(project).Risks.Select(e => e.Position));
    }

    [Fact]
    public void An_unknown_risk_is_not_found()
    {
        // Arrange
        var project = RiskSamples.TreeWithRisks().Project;

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => project.DuplicateRisk(Guid.CreateVersion7()));
        RiskSamples.AssertRisks(project, "R1 R2 R3");
    }
}

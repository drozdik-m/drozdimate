using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.WorkItems;
using MartinDrozdik.DDD.Exceptions;

namespace Drozdimate.Domain.Tests.Projects.Risks;

/// <summary>
/// The rules that all changes of one value of a risk share.
/// </summary>
public class ChangeRiskTests
{
    /// <summary>
    /// Gets the property that each change replaces, for the values that every risk has.
    /// </summary>
    public static TheoryData<string> AllValues =>
    [
        nameof(ProjectRisk.Text),
        nameof(ProjectRisk.Description),
        nameof(ProjectRisk.Rating),
        nameof(ProjectRisk.ImpactMh),
        nameof(ProjectRisk.Response),
        nameof(ProjectRisk.ResponseNote),
        nameof(ProjectRisk.WorkItemId),
        nameof(ProjectRisk.BoundaryId),
    ];

    /// <summary>
    /// Gets the properties a risk can also be without.
    /// </summary>
    public static TheoryData<string> OptionalValues =>
    [
        nameof(ProjectRisk.Rating),
        nameof(ProjectRisk.ImpactMh),
        nameof(ProjectRisk.Response),
        nameof(ProjectRisk.WorkItemId),
        nameof(ProjectRisk.BoundaryId),
    ];

    [Fact]
    public void Every_value_of_a_risk_is_tested_here()
    {
        // Arrange
        var risk = RiskSamples.Find(RiskSamples.TreeWithRisks().Project, "R1");

        // Act & Assert: the own module has a version and tests of its own
        Assert.Equal(RiskSamples.ContentOf(risk).Keys.Except([nameof(ProjectRisk.ModuleId)]).Order(), AllValues.Select(e => e.Data).Order());
    }

    [Theory]
    [MemberData(nameof(AllValues))]
    public void A_value_is_set_on_a_risk_that_has_only_a_text(string property)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Find(tree.Project, "R2");

        // Act & Assert
        AssertOnlyChange(tree.Project, risk, property, NewValue(tree, property));
    }

    [Theory]
    [MemberData(nameof(AllValues))]
    public void A_value_is_replaced_on_a_risk_that_has_every_value(string property)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Complete(tree, "R2");

        // Act & Assert
        AssertOnlyChange(tree.Project, risk, property, NewValue(tree, property));
    }

    [Theory]
    [MemberData(nameof(OptionalValues))]
    public void A_value_is_removed_and_the_others_stay(string property)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Complete(tree, "R2");

        // Act & Assert
        AssertOnlyChange(tree.Project, risk, property, null);
    }

    [Theory]
    [MemberData(nameof(AllValues))]
    public void An_old_version_is_refused_and_nothing_changes(string property)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var risk = RiskSamples.Find(tree.Project, "R2");
        var staleVersion = risk.ConcurrencyToken;
        tree.Project.DescribeRisk(risk.Id, RiskDescription.CreateOrThrow("Newer"), staleVersion);
        var (content, version) = (RiskSamples.ContentOf(risk), risk.ConcurrencyToken);

        // Act
        var exception = Assert.Throws<BusinessConflictException>(() => Change(tree.Project, risk.Id, property, NewValue(tree, property), staleVersion));

        // Assert
        Assert.Equal(RiskList.RiskChangedErrorCode, exception.Code?.Key);
        Assert.Equal(content, RiskSamples.ContentOf(risk));
        Assert.Equal(version, risk.ConcurrencyToken);
    }

    [Theory]
    [MemberData(nameof(AllValues))]
    public void An_unknown_risk_is_not_found(string property)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();

        // Act & Assert
        Assert.Throws<BusinessNotFoundException>(() => Change(tree.Project, Guid.CreateVersion7(), property, NewValue(tree, property), Guid.CreateVersion7()));
    }

    /// <summary>
    /// Changes one value and asserts that the risk has a new version, and that no other value, risk or place changed.
    /// </summary>
    private static void AssertOnlyChange(Project project, ProjectRisk risk, string property, object? value)
    {
        // Arrange
        var expected = RiskSamples.ContentOf(risk);
        expected[property] = value;
        var (version, listVersion) = (risk.ConcurrencyToken, RiskSamples.ListOf(project).ConcurrencyToken);
        var others = Others();

        // Act
        var changed = Change(project, risk.Id, property, value, version);

        // Assert
        Assert.Same(risk, changed);
        Assert.Equal(expected, RiskSamples.ContentOf(risk));
        Assert.NotEqual(version, risk.ConcurrencyToken);
        Assert.Equal(listVersion, RiskSamples.ListOf(project).ConcurrencyToken);
        Assert.Equal(others, Others());

        List<(int Position, Guid Id, Guid Version)> Others()
            => [.. RiskSamples.ListOf(project).Risks.Select(e => (e.Position, e.Id, e == risk ? Guid.Empty : e.ConcurrencyToken))];
    }

    private static object NewValue(WorkItemTree tree, string property) => property switch
    {
        nameof(ProjectRisk.Text) => RiskText.CreateOrThrow("New text"),
        nameof(ProjectRisk.Description) => RiskDescription.CreateOrThrow("New description"),
        nameof(ProjectRisk.Rating) => RiskRating.Create(RiskLikelihood.Rare, RiskImpact.Severe),
        nameof(ProjectRisk.ImpactMh) => RiskImpactMh.CreateOrThrow(0),
        nameof(ProjectRisk.Response) => RiskResponse.Transfer,
        nameof(ProjectRisk.ResponseNote) => RiskResponseNote.CreateOrThrow("New note"),
        nameof(ProjectRisk.WorkItemId) => tree["C"].Id,
        nameof(ProjectRisk.BoundaryId) => BoundarySamples.Find(tree.Project, "C1").Id,
        _ => throw new ArgumentOutOfRangeException(nameof(property), property, "Unknown value."),
    };

    private static ProjectRisk Change(Project project, Guid riskId, string property, object? value, Guid version) => property switch
    {
        nameof(ProjectRisk.Text) => project.ChangeRiskText(riskId, (RiskText)value!, version),
        nameof(ProjectRisk.Description) => project.DescribeRisk(riskId, (RiskDescription)value!, version),
        nameof(ProjectRisk.Rating) => project.RateRisk(riskId, (RiskRating?)value, version),
        nameof(ProjectRisk.ImpactMh) => project.SetRiskImpactMh(riskId, (RiskImpactMh?)value, version),
        nameof(ProjectRisk.Response) => project.RespondToRisk(riskId, (RiskResponse?)value, version),
        nameof(ProjectRisk.ResponseNote) => project.NoteRiskResponse(riskId, (RiskResponseNote)value!, version),
        nameof(ProjectRisk.WorkItemId) => project.LinkRiskToWorkItem(riskId, (Guid?)value, version),
        nameof(ProjectRisk.BoundaryId) => project.LinkRiskToBoundary(riskId, (Guid?)value, version),
        _ => throw new ArgumentOutOfRangeException(nameof(property), property, "Unknown value."),
    };
}

using Drozdimate.Domain.Projects;
using Drozdimate.Domain.Projects.Boundaries;
using Drozdimate.Domain.Projects.Risks;
using Drozdimate.Domain.Projects.WorkItems;
using Drozdimate.Domain.Tests.Projects.Boundaries;
using Drozdimate.Domain.Tests.Projects.WorkItems;

namespace Drozdimate.Domain.Tests.Projects.Risks;

/// <summary>
/// A project loaded without its risks, or without the lists they refer to, refuses the work instead of treating what is missing as empty.
/// </summary>
public class RisksLoadingTests
{
    /// <summary>
    /// Gets every method of <see cref="Project"/> that needs the risks.
    /// </summary>
    public static TheoryData<string> MethodsWithRisks =>
    [
        nameof(Project.AddRisks),
        nameof(Project.ChangeRiskText),
        nameof(Project.DescribeRisk),
        nameof(Project.RateRisk),
        nameof(Project.SetRiskImpactMh),
        nameof(Project.RespondToRisk),
        nameof(Project.NoteRiskResponse),
        nameof(Project.LinkRiskToWorkItem),
        nameof(Project.LinkRiskToBoundary),
        nameof(Project.MoveRisk),
        nameof(Project.DuplicateRisk),
        nameof(Project.RemoveRisk),
        nameof(Project.RestoreRisk),
        nameof(Project.CalculateRiskReserve),
        nameof(Project.RemoveWorkItem),
        nameof(Project.RestoreWorkItems),
        nameof(Project.RemoveBoundary),
        nameof(Project.RestoreBoundary),
        nameof(Project.RemoveArea),
    ];

    /// <summary>
    /// Gets every method on risks that needs the work items too.
    /// </summary>
    public static TheoryData<string> MethodsWithWorkItems =>
    [
        nameof(Project.LinkRiskToWorkItem),
        nameof(Project.RestoreRisk),
        nameof(Project.CalculateRiskReserve),
    ];

    /// <summary>
    /// Gets every method on risks that needs the boundaries too.
    /// </summary>
    public static TheoryData<string> MethodsWithBoundaries =>
    [
        nameof(Project.LinkRiskToBoundary),
        nameof(Project.RestoreRisk),
    ];

    [Theory]
    [MemberData(nameof(MethodsWithRisks))]
    public void Without_the_risks_the_method_throws_and_changes_nothing(string method)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var act = Call(tree, method);
        RiskSamples.ForgetRisks(tree.Project);

        // Act & Assert
        Assert.Throws<InvalidOperationException>(act);
        Assert.Equal(2, tree.Project.Areas.Count());
        tree.AssertDesign("A", " A1", "  A1a", "B");
        BoundarySamples.AssertBoundaries(tree.Project, "C1", "A1", "E1");
    }

    [Theory]
    [MemberData(nameof(MethodsWithWorkItems))]
    public void Without_the_work_items_the_method_throws_and_changes_nothing(string method)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var act = Call(tree, method);
        RiskSamples.ForgetWorkItems(tree.Project);

        // Act & Assert
        Assert.Throws<InvalidOperationException>(act);
        RiskSamples.AssertRisks(tree.Project, "R1 R2 R3");
        Assert.Null(RiskSamples.Find(tree.Project, "R1").WorkItemId);
    }

    [Theory]
    [MemberData(nameof(MethodsWithBoundaries))]
    public void Without_the_boundaries_the_method_throws_and_changes_nothing(string method)
    {
        // Arrange
        var tree = RiskSamples.TreeWithRisks();
        var act = Call(tree, method);
        BoundarySamples.ForgetBoundaries(tree.Project);

        // Act & Assert
        Assert.Throws<InvalidOperationException>(act);
        RiskSamples.AssertRisks(tree.Project, "R1 R2 R3");
        Assert.Null(RiskSamples.Find(tree.Project, "R1").BoundaryId);
    }

    private static Action Call(WorkItemTree tree, string method)
    {
        var project = tree.Project;
        var (risk, item, boundary, area) = (RiskSamples.Find(project, "R1"), tree["A"], BoundarySamples.Find(project, "C1"), project.Areas.First());
        return method switch
        {
            nameof(Project.AddRisks) => () => RiskSamples.Add(project, "R4"),
            nameof(Project.ChangeRiskText) => () => project.ChangeRiskText(risk.Id, RiskText.CreateOrThrow("New"), risk.ConcurrencyToken),
            nameof(Project.DescribeRisk) => () => project.DescribeRisk(risk.Id, RiskDescription.CreateOrThrow("New"), risk.ConcurrencyToken),
            nameof(Project.RateRisk) => () => project.RateRisk(risk.Id, null, risk.ConcurrencyToken),
            nameof(Project.SetRiskImpactMh) => () => project.SetRiskImpactMh(risk.Id, null, risk.ConcurrencyToken),
            nameof(Project.RespondToRisk) => () => project.RespondToRisk(risk.Id, null, risk.ConcurrencyToken),
            nameof(Project.NoteRiskResponse) => () => project.NoteRiskResponse(risk.Id, RiskResponseNote.CreateOrThrow("New"), risk.ConcurrencyToken),
            nameof(Project.LinkRiskToWorkItem) => () => project.LinkRiskToWorkItem(risk.Id, item.Id, risk.ConcurrencyToken),
            nameof(Project.LinkRiskToBoundary) => () => project.LinkRiskToBoundary(risk.Id, boundary.Id, risk.ConcurrencyToken),
            nameof(Project.MoveRisk) => () => project.MoveRisk(risk.Id, RiskSamples.Find(project, "R2").Id),
            nameof(Project.DuplicateRisk) => () => project.DuplicateRisk(risk.Id),
            nameof(Project.RemoveRisk) => () => project.RemoveRisk(risk.Id),
            nameof(Project.RestoreRisk) => () => project.RestoreRisk(Deleted()),
            nameof(Project.CalculateRiskReserve) => () => project.CalculateRiskReserve(),
            nameof(Project.RemoveWorkItem) => () => project.RemoveWorkItem(item.Id),
            nameof(Project.RestoreWorkItems) => () => project.RestoreWorkItems(
                new DeletedWorkItems(area.Id, null, [], [new DeletedWorkItem(item.Id, null, item.Name, item.Description, item.Estimate, ModuleId: null)], [])),
            nameof(Project.RemoveBoundary) => () => project.RemoveBoundary(boundary.Id),
            nameof(Project.RestoreBoundary) => () => project.RestoreBoundary(new DeletedBoundary(boundary.Type, [], boundary.Text, boundary.Description, null, ModuleId: null, [])),
            nameof(Project.RemoveArea) => () => project.RemoveArea(area.Id, area.ConcurrencyToken, expectedWorkItemCount: 4),
            _ => throw new ArgumentOutOfRangeException(nameof(method), method, "Unknown method."),
        };

        DeletedRisk Deleted() => new([], risk.Text, risk.Description, risk.Rating, risk.ImpactMh, risk.Response, risk.ResponseNote, risk.WorkItemId, risk.BoundaryId, risk.ModuleId);
    }
}
